const { expect } = require('chai')
const proxyquire = require('proxyquire')

describe('users.controller.list', () => {
  it('should map users and return meta', async () => {
    const fakeUsers = [
      { _id: '1', primernombreUsuario: 'Juan', segundonombreUsuario: '', primerapellidoUsuario: 'Perez', segundoapellidoUsuario: '', perfil: { perfilUsuario: '/avatars/u1.png' } },
      { _id: '2', primernombreUsuario: 'Ana', segundonombreUsuario: '', primerapellidoUsuario: 'Lopez', segundoapellidoUsuario: '', perfil: {} }
    ]

    const usersServiceStub = {
      search: async (filters, limit, skip) => fakeUsers
    }

    const usersController = proxyquire('../src/controllers/users.controller', {
      '../services/users.service': usersServiceStub
    })

    const req = { query: { limit: '10', skip: '0' } }
    const res = {
      jsonPayload: null,
      status: function () { return this },
      json: function (p) { this.jsonPayload = p }
    }

    await usersController.list(req, res)

    expect(res.jsonPayload).to.be.an('object')
    expect(res.jsonPayload.ok).to.equal(true)
    expect(res.jsonPayload.resultados).to.have.length(2)
    expect(res.jsonPayload.meta).to.deep.equal({ limit: 10, skip: 0, count: 2 })
  })
})
