const proxyquire = require('proxyquire')
const sinon = require('sinon')
const { expect } = require('chai')

describe('grupos.controller transfer & delete', () => {
  let GrupoStub, controller

  beforeEach(() => {
    GrupoStub = {}
    controller = proxyquire('../src/controllers/grupos.controller', {
      '../models/grupos.model': GrupoStub
    })
  })

  it('should return 409 when owner tries to delete and other members exist', async () => {
    const grupo = { members: [{ user: 'u1', role: 'owner' }, { user: 'u2', role: 'member' }], save: sinon.stub().resolves() }
    GrupoStub.findById = sinon.stub().resolves(grupo)

    const req = { params: { id: 'g1' }, user: { _id: 'u1' }, query: {} }
    const res = { status: sinon.stub().returnsThis(), json: sinon.stub() }

    await controller.deleteGroup(req, res)
    expect(res.status.calledWith(409)).to.be.true
    expect(res.json.called).to.be.true
  })

  it('should transfer ownership', async () => {
    const grupo = { members: [{ user: 'u1', role: 'owner' }, { user: 'u2', role: 'member' }], save: sinon.stub().resolves() }
    GrupoStub.findById = sinon.stub().resolves(grupo)

    const req = { params: { id: 'g1' }, user: { _id: 'u1' }, body: { newOwnerId: 'u2' } }
    const res = { json: sinon.stub(), status: sinon.stub().returnsThis() }

    await controller.transferOwnership(req, res)
    expect(grupo.members.some(m => m.role === 'owner' && String(m.user) === 'u2')).to.be.true
    expect(res.json.called).to.be.true
  })

  it('should delete force when owner uses force', async () => {
    const grupo = { members: [{ user: 'u1', role: 'owner' }, { user: 'u2', role: 'member' }], save: sinon.stub().resolves() }
    GrupoStub.findById = sinon.stub().resolves(grupo)

    const req = { params: { id: 'g1' }, user: { _id: 'u1' }, query: { force: 'true' } }
    const res = { json: sinon.stub() }

    await controller.deleteGroup(req, res)
    expect(grupo.estado).to.equal('deleted')
    expect(res.json.calledWith({ ok: true })).to.be.true
  })
})
