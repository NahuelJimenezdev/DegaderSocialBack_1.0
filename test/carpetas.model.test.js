const { expect } = require('chai')
const sinon = require('sinon')
const proxyquire = require('proxyquire')

describe('carpetaspersonales.model tienePermiso (lectura por iglesia/area)', () => {
  let CarpetModel
  let UsuarioMock
  let AreaMock

  beforeEach(() => {
    // Mock Usuario.findById
    UsuarioMock = {
      findById: sinon.stub()
    }

    AreaMock = {
      findById: sinon.stub()
    }

    // Cargar el modelo con mocks
    CarpetModel = proxyquire('../src/models/carpetaspersonales.model', {
      './usuarios.model': UsuarioMock,
      './areas.model': AreaMock
    })
  })

  afterEach(() => sinon.restore())

  it('debe permitir lectura si user.iglesia coincide con carpeta.iglesia', async () => {
    const fakeUser = { _id: 'u1', iglesia: 'i1' }
    UsuarioMock.findById.resolves(fakeUser)

    const Carpeta = new CarpetModel({ nombre: 'T', descripcion: 'desc larga', propietario: 'u2' })
    // Asignar iglesia explícitamente en la instancia para entornos de test
    Carpeta.iglesia = 'i1'
    // Algunos mocks/instancias guardan datos en _doc; asegurar ambas formas
    if (Carpeta._doc) Carpeta._doc.iglesia = 'i1'

    const ok = await Carpeta.tienePermiso('u1', 'lectura')
    expect(ok).to.equal(true)
  })
})
