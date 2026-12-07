import { UsuarioRepository } from "../repository/usuario.repository";
import bcrypt from "bcrypt";

// Se compara contra este hash cuando el correo no existe, así el tiempo de respuesta no delata qué cuentas hay.
const HASH_FALSO = bcrypt.hashSync('contraseña-inexistente', 10);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** La contraseña es correcta pero todavía falta confirmar el correo. */
export class SinVerificarError extends Error {}

export class UsuarioService{

    constructor(private usuarioRepository: UsuarioRepository){}

    async signUp(data: any){
        const nombre = typeof data?.nombre === 'string' ? data.nombre.trim() : '';
        const apellido = typeof data?.apellido === 'string' ? data.apellido.trim() : '';
        const correo = typeof data?.correo === 'string' ? data.correo.trim().toLowerCase() : '';
        const password = typeof data?.password === 'string' ? data.password : '';

        if(!nombre || !apellido){
            throw new Error('El nombre y el apellido son obligatorios.');
        }

        if(nombre.length > 100 || apellido.length > 100){
            throw new Error('El nombre o el apellido son demasiado largos.');
        }

        if(!EMAIL_REGEX.test(correo) || correo.length > 255){
            throw new Error('El correo no es válido.');
        }

        if(password.length < 8 || password.length > 72){
            throw new Error('La contraseña debe tener entre 8 y 72 caracteres.');
        }

        const usuario = await this.usuarioRepository.getUserByEmail(correo);

        if(usuario !== null){
            throw new Error('El email ingresado ya existe.');
        }

        const passHashed = await bcrypt.hash(password, 10);

        return await this.usuarioRepository.createUser({ nombre, apellido, correo, password: passHashed });
    }

    async signIn(email:string, pass:string){
        const correo = typeof email === 'string' ? email.trim().toLowerCase() : '';
        const usuario = correo ? await this.usuarioRepository.getUserByEmail(correo) : null;

        // Mismo mensaje en los dos casos para no revelar qué correos están registrados.
        const clave = typeof pass === 'string' ? pass.slice(0, 72) : '';
        const passOk = await bcrypt.compare(clave, usuario?.password ?? HASH_FALSO) && !!usuario;

        if(!usuario || !passOk){
            throw new Error('Correo o contraseña incorrectos.');
        }

        // Se revisa después de la contraseña: así no se revela el estado de una cuenta ajena.
        if(!usuario.verificado && usuario.tokenVerificacion){
            throw new SinVerificarError('Todavía no confirmaste tu correo. Revisá tu bandeja de entrada (y el spam).');
        }

        return {
            id: usuario.id,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            correo: usuario.correo,
            rol: usuario.rol
        };
    }

    async getUserById(id:number){
        const user = await this.usuarioRepository.getUserById(id);

        if(!user){
            throw new Error(`No se encontró al usuario de id ${id}`);
        }

        return user;
    }

}
