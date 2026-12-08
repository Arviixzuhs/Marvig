import * as fs from 'fs'
import { FileService } from '@/modules/file/file.service'
import { resolve, join } from 'path'
import { FileController } from '@/modules/file/file.controller'
import { BadRequestException } from '@nestjs/common'
import { UploadFileQueryDto, FileUploadVisibility } from '@/modules/file/dto/upload-file-query.dto'

const privateUploadPath = resolve(process.cwd(), 'private-uploads')

const buildFile = (overrides: Partial<Express.Multer.File> = {}): Express.Multer.File =>
  ({
    fieldname: 'file',
    originalname: 'comprobante.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: 1024,
    destination: '',
    filename: '',
    path: '',
    buffer: Buffer.from('contenido-de-prueba'),
    ...overrides,
  }) as Express.Multer.File

describe('Carga de comprobantes (C.P-18)', () => {
  let fileService: FileService

  beforeEach(() => {
    fileService = new FileService()
    process.env.API_URL = 'http://localhost:3000'
  })

  describe('FileService', () => {
    it('guarda el comprobante en private-uploads con un nombre seguro y devuelve su ruta privada', () => {
      const filename = fileService.saveFile(
        buildFile({ originalname: 'comprobante de pago!.jpg' }),
        FileUploadVisibility.PRIVATE,
      )

      try {
        expect(filename).not.toMatch(/[/\\]/)
        expect(filename).not.toContain('..')
        expect(filename.endsWith('.jpg')).toBe(true)
        expect(fs.existsSync(join(privateUploadPath, filename))).toBe(true)

        const url = fileService.generateFileUrl(filename, FileUploadVisibility.PRIVATE)
        expect(url).toBe(`http://localhost:3000/file/private/${filename}`)
      } finally {
        fileService.deleteFile(filename, FileUploadVisibility.PRIVATE)
      }
    })

    it('sanitiza nombres de archivo con rutas de directorio para evitar path traversal', () => {
      const filename = fileService.saveFile(
        buildFile({ originalname: '../../../etc/passwd.jpg' }),
        FileUploadVisibility.PRIVATE,
      )

      try {
        expect(filename).not.toContain('..')
        expect(filename).not.toMatch(/[/\\]/)
        expect(fs.existsSync(join(privateUploadPath, filename))).toBe(true)
      } finally {
        fileService.deleteFile(filename, FileUploadVisibility.PRIVATE)
      }
    })

    it('resuelve la ruta de un archivo privado existente y rechaza los inexistentes', () => {
      const filename = fileService.saveFile(buildFile(), FileUploadVisibility.PRIVATE)

      try {
        const filePath = fileService.getPrivateFilePath(filename)
        expect(filePath).toBe(join(privateUploadPath, filename))
        expect(fileService.getPrivateFilePath('../../secret.txt')).toBeNull()
        expect(fileService.getPrivateFilePath('no-existe.jpg')).toBeNull()
      } finally {
        fileService.deleteFile(filename, FileUploadVisibility.PRIVATE)
      }
    })

    it('valida el tipo MIME del comprobante contra los formatos permitidos', () => {
      const allowed = ['image/jpeg', 'image/png', 'application/pdf']

      expect(() =>
        fileService.validateFileType(buildFile({ mimetype: 'image/png' }), allowed),
      ).not.toThrow()
      expect(() =>
        fileService.validateFileType(buildFile({ mimetype: 'application/x-msdownload' }), allowed),
      ).toThrow('Tipo de archivo no válido')
    })

    it('lanza error al eliminar un archivo que no existe', () => {
      expect(() =>
        fileService.deleteFile('fantasma.jpg', FileUploadVisibility.PRIVATE),
      ).toThrow('Archivo no encontrado.')
    })
  })

  describe('FileController', () => {
    let saveFileMock: jest.Mock
    let generateFileUrlMock: jest.Mock
    let controller: FileController

    beforeEach(() => {
      saveFileMock = jest.fn().mockReturnValue('comprobante-abc123.jpg')
      generateFileUrlMock = jest.fn().mockReturnValue('http://localhost:3000/file/private/comprobante-abc123.jpg')

      const fileServiceMock = {
        saveFile: saveFileMock,
        generateFileUrl: generateFileUrlMock,
      } as unknown as FileService

      controller = new FileController(fileServiceMock)
    })

    it('rechaza la carga cuando no se adjunta ningún archivo', () => {
      const query = new UploadFileQueryDto()

      expect(() =>
        controller.uploadFile(undefined as unknown as Express.Multer.File, query),
      ).toThrow(BadRequestException)
      expect(saveFileMock).not.toHaveBeenCalled()
    })

    it('rechaza la carga múltiple cuando la lista de archivos está vacía', () => {
      const query = new UploadFileQueryDto()

      expect(() => controller.uploadFiles([], query)).toThrow(BadRequestException)
    })

    it('guarda el comprobante y devuelve la URL privada para consulta posterior', () => {
      const query = new UploadFileQueryDto()
      query.visibility = FileUploadVisibility.PRIVATE
      const file = buildFile()

      const result = controller.uploadFile(file, query)

      expect(saveFileMock).toHaveBeenCalledWith(file, FileUploadVisibility.PRIVATE)
      expect(result.fileUrl).toContain('comprobante-abc123.jpg')
    })
  })
})
