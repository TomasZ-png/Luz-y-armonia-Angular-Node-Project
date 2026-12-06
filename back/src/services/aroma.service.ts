import { AromaRepository } from '../repository/aroma.repository';
import { prisma } from '../prisma';
import { ValidacionError } from './producto.service';

export class AromaService{
    constructor(private aromaRepository: AromaRepository){}

    async getAll(){
        return await this.aromaRepository.getAll();
    }

    async create(aroma:any){
        const nombre = typeof aroma === 'string' ? aroma.trim().toUpperCase() : '';

        if(!nombre || nombre.length > 100){
            throw new ValidacionError('El nombre del aroma es obligatorio (máximo 100 caracteres).');
        }

        const arom = await this.aromaRepository.getByName(nombre);

        if(arom){
            throw new ValidacionError('Ya existe un aroma con ese nombre');
        }

        return await this.aromaRepository.create(nombre);
    }

    async delete(id:number){
        const aroma = await this.aromaRepository.getById(id);

        if(!aroma){
            throw new ValidacionError('No existe el aroma con el id brindado');
        }

        // En la base, borrar un aroma borra en cascada las variantes de todos los productos.
        // Por eso solo se permite si ningún producto lo usa.
        const enUso = await prisma.varianteProducto.count({ where: { idAroma: id } });

        if(enUso > 0){
            throw new ValidacionError(`No se puede eliminar: lo usan ${enUso} variante(s) de productos. Desactivá esas variantes en su lugar.`);
        }

        return await this.aromaRepository.delete(id);
    }
}
