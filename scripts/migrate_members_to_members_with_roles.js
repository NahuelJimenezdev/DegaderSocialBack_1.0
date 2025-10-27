#!/usr/bin/env node
/**
 * Script de migración:
 * Convierte el campo `miembros: [ObjectId]` a `members: [{ user, role }]` en la colección de grupos.
 * Uso:
 *  node migrate_members_to_members_with_roles.js          -> dry-run (solo informa)
 *  node migrate_members_to_members_with_roles.js --apply  -> aplica los cambios
 *  node migrate_members_to_members_with_roles.js --apply --backup -> aplica y guarda backup JSON
 */

const path = require('path')
const fs = require('fs')
const mongooseConnect = require('../src/config/db')
const Grupo = require('../src/models/grupos.model')
const { ROLES } = require('../src/constants/roles')

const argv = process.argv.slice(2)
const APPLY = argv.includes('--apply')
const BACKUP = argv.includes('--backup')

async function run() {
  try {
    await mongooseConnect()
    console.log('Conectado a la base de datos')

    const grupos = await Grupo.find({ $or: [{ miembros: { $exists: true } }, { members: { $exists: false } }] }).lean()
    console.log(`Se encontraron ${grupos.length} grupos que potencialmente requieren migración`)

    if (!APPLY) {
      console.log('Modo dry-run: ningun cambio será aplicado. Ejecuta con --apply para aplicar los cambios.')
      grupos.slice(0, 10).forEach(g => {
        console.log(` - ${g._id} (${g.nombre || 'sin nombre'}) miembros:${(g.miembros || []).length} members:${(g.members || []).length}`)
      })
      process.exit(0)
    }

    // backup opcional
    if (BACKUP) {
      const backupPath = path.resolve(process.cwd(), `grupos_backup_${Date.now()}.json`)
      fs.writeFileSync(backupPath, JSON.stringify(grupos, null, 2), 'utf8')
      console.log('Backup guardado en', backupPath)
    }

    let migrated = 0
    for (const g of grupos) {
      // Cargar documento completo
      const doc = await Grupo.findById(g._id)
      if (!doc) continue
      // Si ya tiene members y no tiene miembros, nada que hacer
      if (Array.isArray(doc.members) && doc.members.length > 0) continue
      // si tiene miembros (antiguo), convertir
      if (Array.isArray(doc.miembros) && doc.miembros.length > 0) {
        doc.members = doc.miembros.map(u => ({ user: u, role: ROLES.MEMBER }))
        // eliminar campo antiguo por seguridad
        doc.miembros = undefined
        await doc.save()
        migrated++
        console.log(`Migrado grupo ${doc._id} -> members ${doc.members.length}`)
      }
    }

    console.log(`Migración completada. Migrados: ${migrated}`)
    process.exit(0)
  } catch (e) {
    console.error('Error en migración', e)
    process.exit(2)
  }
}

run()
