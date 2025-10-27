const { expect } = require('chai')
const sinon = require('sinon')
const proxyquire = require('proxyquire')

describe('sockets index post:new handling', () => {
  it('should not emit post:created when socket unauthenticated (server handler)', (done) => {
    // Build a fake io that supports use and on
    let connectionHandler
    const io = {
      use: function (mw) { /* accept middleware */ },
      on: function (evt, cb) { if (evt === 'connection') connectionHandler = cb },
      to: sinon.stub().returnsThis(),
      emit: sinon.stub(),
      sockets: { adapter: { rooms: new Map() } }
    }

    // Require and initialize module with fake io
    require('../src/sockets/index')(io)

    // Simulate a connection with unauthenticated socket
    const fakeSocket = {
      id: 's1',
      rooms: new Set(),
      on: function (event, cb) { if (event === 'post:new') this._onPostNew = cb },
      emit: sinon.stub(),
      user: null // not authenticated
    }

    // trigger connection
    connectionHandler(fakeSocket)

    // simulate incoming post:new
    if (fakeSocket._onPostNew) fakeSocket._onPostNew({ text: 'hola' })

    // fakeSocket.emit should have been called with error:unauthenticated
    setTimeout(() => {
      try {
        sinon.assert.calledWith(fakeSocket.emit, 'error:unauthenticated')
        done()
      } catch (e) {
        done(e)
      }
    }, 20)
  })
})
