import { mensajePublico } from "../services/errores";
import { type Request, type Response} from 'express';
import { UsuarioRepository } from "../repository/usuario.repository";
import { UsuarioService } from "../services/usuario.service";
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../middlewares/jwt.middleware';

const usuarioRepository = new UsuarioRepository();
const usuarioService = new UsuarioService(usuarioRepository);

const SIETE_DIAS_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
};

async function iniciarSesion(res: Response, idUsuario: number){
    const version = await usuarioRepository.getTokenVersion(idUsuario) ?? 0;
    const token = jwt.sign({ sub: idUsuario, v: version }, JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' });
    res.cookie('token', token, { ...cookieOptions, maxAge: SIETE_DIAS_MS });
}

export class UsuarioController {

    async signUp(req:Request, res:Response){
        try {
            const newUser = await usuarioService.signUp(req.body);
            // Queda logueado al registrarse (antes el front lo mostraba logueado pero sin cookie).
            await iniciarSesion(res, newUser.id);
            res.status(200).json({message: 'Usuario registrado correctamente', usuario: newUser});
        } catch (error:any) {
            res.status(400).json({error: mensajePublico(error)});
        }
    }

    async login(req:Request, res:Response){
        try {
            const { correo, password } = req.body ?? {};
            const usuarioLogueado = await usuarioService.signIn(correo, password);

            await iniciarSesion(res, usuarioLogueado.id);

            res.status(200).json({message: 'Usuario logueado correctamente.', usuario: usuarioLogueado})
        } catch (error:any) {
            res.status(400).json({error: mensajePublico(error)})
        }
    }

    async logout(req:Request, res:Response){
        // Además de borrar la cookie, el token queda inválido aunque alguien lo hubiera copiado.
        if(req.user?.id){
            await usuarioRepository.revocarSesiones(req.user.id).catch(() => {});
        }
        res.clearCookie('token', cookieOptions);
        res.status(200).json({ message: 'Sesión cerrada' });
    }

    /** Devuelve el usuario de la cookie actual (sirve para que el front valide la sesión). */
    async me(req:Request, res:Response){
        try {
            const user = await usuarioRepository.getUserById(req.user!.id);

            if(!user){
                res.clearCookie('token', cookieOptions);
                return res.status(401).json({ error: 'No autenticado' });
            }

            res.status(200).json({ usuario: user });
        } catch (error:any) {
            res.status(400).json({error: mensajePublico(error)});
        }
    }

}
