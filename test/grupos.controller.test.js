const { expect } = require('chai')
const sinon = require('sinon')
const proxyquire = require('proxyquire')

describe('grupos.controller', () => {
  let GrupoStub
  let controller

  beforeEach(() => {
    GrupoStub = {}
    controller = proxyquire('../src/controllers/grupos.controller', {
      '../models/grupos.model': GrupoStub,
      '../constants/roles': { ROLES: { MEMBER: 'member', ADMIN: 'admin', MODERATOR: 'moderador', OWNER: 'owner' } }
    })
  })

  afterEach(() => sinon.restore())

  it('list should return enriched items with miembrosCount', async () => {
    const fakeGroups = [{ _id: 'g1', members: [1, 2] }, { _id: 'g2', members: [] }]
    // stub chain: find().sort().skip().limit().lean()
    GrupoStub.find = sinon.stub().returns({ sort: sinon.stub().returns({ skip: sinon.stub().returns({ limit: sinon.stub().returns({ lean: sinon.stub().resolves(fakeGroups) }) }) }) })

    const req = { query: {} }
    const res = { json: sinon.spy() }

    await controller.list(req, res)

    expect(res.json.calledOnce).to.be.true
    const arg = res.json.firstCall.args[0]
    expect(arg).to.be.an('array')
    expect(arg[0]).to.have.property('miembrosCount', 2)
    expect(arg[1]).to.have.property('miembrosCount', 0)
  })

  it('requestJoin should prevent duplicate pending requests', async () => {
    const grupo = { joinRequests: [{ user: 'u1', status: 'pending' }], save: sinon.stub().resolves() }
    GrupoStub.findById = sinon.stub().resolves(grupo)

    const req = { params: { id: 'g1' }, user: { _id: 'u1' }, body: {} }
    const res = { status: sinon.stub().returnsThis(), json: sinon.spy() }

    await controller.requestJoin(req, res)

    expect(res.status.calledOnceWith(400)).to.be.true
    expect(res.json.calledOnce).to.be.true
  })

  it('approveJoin should require permissions and add member', async () => {
    const joinRequests = [{ _id: 'r1', user: 'u2', status: 'pending' }]
    joinRequests.id = function (id) { return this.find(x => x._id === id) }
    const grupo = { members: [{ user: 'u1', role: 'owner' }], joinRequests, save: sinon.stub().resolves() }
    GrupoStub.findById = sinon.stub().resolves(grupo)

    const req = { params: { id: 'g1', requestId: 'r1' }, user: { _id: 'u1', role: 'owner' } }
    const res = { status: sinon.stub().returnsThis(), json: sinon.spy() }

    await controller.approveJoin(req, res)

    expect(res.json.calledOnce).to.be.true
    expect(grupo.members.some(m => String(m.user) === String('u2'))).to.be.true
  })

  it('create should save and return miembrosCount', async () => {
    // Create a fake constructor that simulates Mongoose model instance
    const fakeObj = { _id: 'gnew', members: [] }
    const saveStub = sinon.stub().resolves()
    const GrupoConstructor = function (payload) {
      this.save = saveStub
      this.toObject = () => fakeObj
    }

    const controllerLocal = proxyquire('../src/controllers/grupos.controller', {
      '../models/grupos.model': GrupoConstructor,
      '../constants/roles': { ROLES: { MEMBER: 'member', ADMIN: 'admin', MODERATOR: 'moderador', OWNER: 'owner' } }
    })

    const req = { body: { nombre: 'Grupo Test' } }
    const res = { status: sinon.stub().returnsThis(), json: sinon.spy() }

    await controllerLocal.create(req, res)

    expect(saveStub.calledOnce).to.be.true
    expect(res.status.calledOnceWith(201)).to.be.true
    expect(res.json.calledOnce).to.be.true
    const arg = res.json.firstCall.args[0]
    expect(arg).to.have.property('miembrosCount', 0)
  })
})
