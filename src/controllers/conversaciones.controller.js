const conversacionesService = require('../services/conversaciones.service')

exports.list = async (req, res) => {
  try {
    const userId = req.user ? req.user._id : req.query.userId
    const convs = await conversacionesService.listConversationsForUser(userId)
    res.json({ resultados: convs })
  } catch (e) {
    console.error('Error list conversaciones', e)
    res.status(500).json({ message: e.message })
  }
}

exports.get = async (req, res) => {
  try {
    const conv = await conversacionesService.getConversationById(req.params.id)
    if (!conv) return res.status(404).json({ message: 'Conversación no encontrada' })
    res.json(conv)
  } catch (e) {
    console.error('Error get conversacion', e)
    res.status(500).json({ message: e.message })
  }
}

exports.createMessage = async (req, res) => {
  try {
    const conversacionId = req.params.id
    const fromUserId = req.user ? req.user._id : req.body.from
    let toUserId = req.body.to
    const cuerpo = req.body.texto || req.body.cuerpo || req.body.text

    if (!fromUserId || !cuerpo) return res.status(400).json({ message: 'Faltan datos' })

    console.log(`➡️ createMessage request: conv=${conversacionId} from=${fromUserId} to=${toUserId} text=${String(cuerpo).slice(0, 80)}`)

    // Si no se proporcionó 'to', intentar deducirlo a partir de la conversacion
    if (!toUserId) {
      try {
        const conv = await conversacionesService.getConversationById(conversacionId)
        if (conv && conv.miembros && Array.isArray(conv.miembros)) {
          const other = conv.miembros.find(m => String(m._id) !== String(fromUserId))
          toUserId = other?._id || null
        }
      } catch (e) {
        console.warn('No se pudo deducir toUserId desde la conversacion', e)
      }
    }

    const msg = await conversacionesService.createMessage({ conversacionId, fromUserId, toUserId, cuerpo })
    console.log(`✅ createMessage saved: id=${msg._id} conversacion=${conversacionId} from=${msg.de} para=${msg.para}`)
    res.status(201).json(msg)
  } catch (e) {
    console.error('Error createMessage', e)
    res.status(500).json({ message: e.message })
  }
}

exports.findOrCreateDM = async (req, res) => {
  try {
    const otherId = req.params.otherId
    const me = req.user ? req.user._id : null
    if (!me) return res.status(401).json({ message: 'No autenticado' })
    const conv = await conversacionesService.findOrCreateDM(me, otherId)
    res.json(conv)
  } catch (e) {
    console.error('Error findOrCreateDM', e)
    res.status(500).json({ message: e.message })
  }
}
