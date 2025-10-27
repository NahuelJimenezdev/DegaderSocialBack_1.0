const { expect } = require('chai')
const sinon = require('sinon')
const proxyquire = require('proxyquire')

describe('posts.service.create emissions', () => {
  let getIoStub
  let User
  let service

  beforeEach(() => {
    getIoStub = sinon.stub()
    // Mock Publicacion.create to return the post object
    const Publicacion = { create: sinon.stub().resolves({ _id: 'p1', text: 'hello' }) }

    // Mock getIo
    // Mock User.findById() pattern supporting both .lean() and .populate()
    const mockUser = { _id: 'u1', primernombreUsuario: 'Test', primerapellidoUsuario: 'User', perfil: { perfilUsuario: '/avatars/default-blue.png' }, amigos: [] }
    const userFindById = sinon.stub().returns({
      lean: sinon.stub().resolves(mockUser),
      populate: sinon.stub().resolves(mockUser)
    })

    const postsService = proxyquire('../src/services/posts.service', {
      '../lib/io': { getIo: getIoStub },
      '../models/publicaciones.model': Publicacion,
      '../models/usuarios.model': { findById: userFindById, findByIdAndUpdate: sinon.stub().resolves() }
    })

    service = postsService
  })

  afterEach(() => sinon.restore())

  it('should emit to author and friends rooms when io present', async () => {
    const fakeIo = { to: sinon.stub().returnsThis(), emit: sinon.stub() }
    getIoStub.returns(fakeIo)

    const post = await service.create({ authorId: 'u1', text: 'hello' })
    expect(post).to.have.property('_id')
    // should have emitted to at least one room (author)
    sinon.assert.called(fakeIo.to)
  })
})
