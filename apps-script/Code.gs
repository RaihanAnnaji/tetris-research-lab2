// V8, hanya web app server. SECRET disimpan di Script Properties, bukan pada sel.
var columns = {
  Configuration: ['experimentId', 'phase', 'appVersion', 'engineVersion'],
  Seeds: ['experimentId', 'pool', 'id', 'seed'],
  'PSO Summary': ['experimentId', 'run', 'fitness', 'validation'],
  'PSO Weights': ['experimentId', 'weightId', 'weights'],
  Participants: [
    'experimentId',
    'participantId',
    'phase',
    'state',
    'experience',
    'frequency',
    'deviceType',
    'order',
    'trial',
    'consentedAt',
    'consentVersion',
  ],
  'Human Results': [
    'experimentId',
    'participantId',
    'phase',
    'trial',
    'seedId',
    'randomSeed',
    'score',
    'lineClear',
    'tetrominoCount',
    'survivalTime',
    'endStatus',
    'timestamp',
    'validity',
    'technicalInterruption',
  ],
  'Bot Results': [
    'experimentId',
    'phase',
    'group',
    'trial',
    'seedId',
    'randomSeed',
    'score',
    'lineClear',
    'tetrominoCount',
    'survivalTime',
    'endStatus',
    'validity',
  ],
  Audit: ['participantId', 'event', 'timestamp', 'sessionId'],
}
function db_() {
  return SpreadsheetApp.openById(
    PropertiesService.getScriptProperties().getProperty('SHEET_ID'),
  )
}
function setup() {
  var db = db_()
  Object.keys(columns).forEach(function (name) {
    var t = db.getSheetByName(name) || db.insertSheet(name)
    if (!t.getLastRow()) {
      t.appendRow(
        ['ID'].concat(
          columns[name],
          Array.from({ length: 10 }, function (_, i) {
            return 'JSON ' + (i + 1)
          }),
        ),
      )
      t.setFrozenRows(1)
    }
  })
}
function safe_(x) {
  if (typeof x === 'number') return x
  var s = x == null ? '' : String(x)
  return /^[\s\u0000-\u001f]*[=+@-]/.test(s) ? "'" + s : s
}
// Awalan tetap mencegah Sheets menafsirkan potongan JSON sebagai rumus.
function table_(name) {
  var t = db_().getSheetByName(name),
    cols = columns[name]
  if (!t) throw Error('SETUP')
  var n = t.getLastRow() - 1
  var keys = n
    ? t
        .getRange(2, 1, n, 1)
        .getValues()
        .map(function (r) {
          return r[0]
        })
    : []
  function decode(row) {
    return JSON.parse(
      row
        .slice(cols.length + 1)
        .map(function (x) {
          return x ? String(x).slice(1) : ''
        })
        .join(''),
    )
  }
  function encode(key, x) {
    var parts = JSON.stringify(x).match(/[\s\S]{1,44000}/g) || []
    if (parts.length > 10) throw Error('SIZE')
    return [safe_(key)].concat(
      cols.map(function (c) {
        return safe_(x[c])
      }),
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
        return parts[i] ? '#' + parts[i] : ''
      }),
    )
  }
  return {
    keys: keys,
    page: function (offset, limit) {
      var count = Math.min(limit, n - offset)
      return {
        rows:
          count > 0
            ? t
                .getRange(2 + offset, 1, count, cols.length + 11)
                .getValues()
                .map(decode)
            : [],
        next: offset + limit < n ? offset + limit : null,
      }
    },
    all: function () {
      return n
        ? t
            .getRange(2, 1, n, cols.length + 11)
            .getValues()
            .map(decode)
        : []
    },
    get: function (key) {
      var i = keys.indexOf(key)
      return i < 0
        ? null
        : decode(t.getRange(i + 2, 1, 1, cols.length + 11).getValues()[0])
    },
    put: function (key, x) {
      var i = keys.indexOf(key)
      if (i < 0) {
        i = keys.length
        keys.push(key)
        n++
      }
      t.getRange(i + 2, 1, 1, cols.length + 11).setValues([encode(key, x)])
    },
    add: function (rows) {
      var vals = []
      rows.forEach(function (r) {
        if (keys.indexOf(r[0]) < 0) {
          keys.push(r[0])
          vals.push(encode(r[0], r[1]))
        }
      })
      if (vals.length) {
        t.getRange(n + 2, 1, vals.length, cols.length + 11).setValues(vals)
        n += vals.length
      }
      return vals.length
    },
  }
}
function handle_(x) {
  var now = Date.now(),
    stamp = new Date(now).toISOString()
  function check(v, msg) {
    if (!v) throw Error(msg || 'DENIED')
  }
  if (x.op === 'ping')
    return {
      ok: Object.keys(columns).every(function (n) {
        return !!db_().getSheetByName(n)
      }),
    }
  var conf = table_('Configuration')
  if (x.op === 'publish') {
    var c = x.data,
      prev = conf.get(c.key)
    if (prev) check(JSON.stringify(prev) === JSON.stringify(c), 'IMMUTABLE')
    table_('Seeds').add(
      c.p.seeds.map(function (a) {
        return [c.key + '_' + a.id, Object.assign({ experimentId: c.p.id }, a)]
      }),
    )
    if (c.phase === 'main') {
      table_('PSO Summary').add(
        c.candidates.map(function (a) {
          return [
            c.key + '_' + a.run,
            Object.assign({ experimentId: c.p.id }, a),
          ]
        }),
      )
      table_('PSO Weights').put(c.key, {
        experimentId: c.p.id,
        weightId: c.p.weightId,
        weights: c.p.final,
      })
    }
    conf.put(c.key, c)
    return { ok: true }
  }
  if (x.op === 'bots') {
    var cfgBot = conf.get(x.key)
    check(cfgBot, 'PUBLISH')
    var botSeeds = cfgBot.p.seeds.filter(function (s) {
      return cfgBot.phase === 'pilot'
        ? s.pool === 'P'
        : s.pool === 'shared' || s.pool === 'X'
    })
    x.rows.forEach(function (row) {
      var seed = botSeeds[row.trial - 1]
      check(
        row.experimentId === cfgBot.p.id &&
          seed &&
          seed.id === row.seedId &&
          seed.seed === row.randomSeed,
      )
      check(
        row.sessionId ===
          [
            cfgBot.p.id,
            cfgBot.p.configId,
            cfgBot.phase,
            row.group,
            row.seedId,
          ].join('_'),
      )
      check(
        row.weightId ===
          (row.group === 'baseline'
            ? 'Lee-2013'
            : cfgBot.phase === 'pilot'
              ? 'pilot'
              : cfgBot.p.weightId),
      )
    })
    return {
      added: table_('Bot Results').add(
        x.rows.map(function (a) {
          return [a.sessionId, a]
        }),
      ),
    }
  }
  var people = table_('Participants')
  if (x.op === 'list') {
    var a = people.all().filter(function (v) {
      return v.key === x.key
    })
    a.forEach(function (v) {
      delete v.hash
    })
    var page = table_('Human Results').page(x.offset || 0, 6)
    return {
      published: !!conf.get(x.key),
      people: a,
      next: page.next,
      rows: page.rows.filter(function (v) {
        return v.key === x.key
      }),
    }
  }
  if (x.op === 'issue') {
    var spec = conf.get(x.key)
    check(spec, 'PUBLISH')
    var all = people.all().filter(function (v) {
      return v.key === x.key
    })
    var slot = 0,
      limit = spec.phase === 'main' ? 20 : 5
    check(all.length < limit + (spec.phase === 'main' ? 4 : 0), 'FULL')
    if (x.replace) {
      var old = all.find(function (v) {
        return v.participantId === x.replace
      })
      check(
        old &&
          old.state !== 'done' &&
          old.state !== 'revoked' &&
          all.length < 24,
        'FULL',
      )
      old.state = 'revoked'
      people.put(old.hash, old)
      slot = old.slot
    } else {
      while (
        all.some(function (v) {
          return v.slot === slot && v.state !== 'revoked'
        })
      )
        slot++
      check(slot < limit, 'FULL')
    }
    var id =
      (spec.phase === 'main' ? 'R' : 'U') +
      String(all.length + 1).padStart(2, '0')
    var person = {
      key: x.key,
      experimentId: spec.p.id,
      hash: x.hash,
      participantId: id,
      phase: spec.phase,
      order: spec.phase === 'main' ? spec.orders[slot] : '12345',
      slot: slot,
      block: Math.floor(slot / 10) + 1,
      trial: 0,
      state: 'invited',
      next: 0,
      training: 0,
      attempt: 0,
    }
    people.put(x.hash, person)
    return { id: id }
  }
  var p = people.get(x.hash)
  check(p && p.state !== 'revoked')
  var cfg = conf.get(p.key)
  check(cfg, 'PUBLISH')
  var results = table_('Human Results')
  function save() {
    people.put(x.hash, p)
  }
  function advance(row) {
    p.trial = row.trial
    p.active = null
    p.attempt = 0
    p.next = row.saved + 60000
    if (p.trial === 5) p.state = 'done'
    save()
  }
  // Pemulihan jika penulisan hasil berhasil, tetapi pembaruan baris peserta terputus.
  if (p.active) {
    var found = results.get(p.active.id)
    if (found) advance(found)
  }
  if (x.op === 'consent' && p.state === 'invited') {
    p.experience = x.info.experience
    p.frequency = x.info.frequency
    p.deviceType = x.info.deviceType
    p.consentVersion = x.version
    p.consentedAt = stamp
    p.age18 = true
    p.consent = true
    p.inputMethod = 'keyboard'
    p.state = 'registered'
    save()
  }
  if (x.op === 'train') {
    check(
      p.state === 'registered' && !p.active && p.trial === 0 && p.attempt === 0,
    )
    if (!p.training) {
      p.training = now + 120000
      p.next = p.training
      save()
    }
  }
  if (x.op === 'start') {
    check(
      p.state === 'registered' && p.training && p.next <= now && p.trial < 5,
      'WAIT',
    )
    if (!p.active) {
      p.active = { id: x.id, started: now }
      save()
    }
  }
  if (x.op === 'interrupt') {
    check(p.active && p.active.id === x.id)
    table_('Audit').put(x.id, {
      participantId: p.participantId,
      experimentId: p.experimentId,
      key: p.key,
      trial: p.trial + 1,
      attempt: p.attempt + 1,
      event: 'technical',
      timestamp: stamp,
      sessionId: x.id,
    })
    p.active = null
    p.attempt++
    p.next = now + 60000
    if (p.attempt > 1) p.state = 'incomplete'
    save()
  }
  if (x.op === 'withdraw') {
    p.active = null
    p.state = 'revoked'
    save()
    return { ok: true }
  }
  if (x.op === 'commit') {
    var row = x.row,
      other = results.get(row.sessionId)
    if (other) {
      check(other.key === p.key && other.participantId === p.participantId)
      return { saved: true, duplicate: true, id: row.sessionId }
    }
    check(
      p.active &&
        p.active.id === row.sessionId &&
        row.trial === p.trial + 1 &&
        p.state === 'registered' &&
        row.participantId === p.participantId &&
        row.key === p.key,
    )
    check(now - p.active.started + 1500 >= row.survivalTime * 1000, 'CLOCK')
    row.saved = now
    results.put(row.sessionId, row)
    advance(row)
    return { saved: true, id: row.sessionId }
  }
  if (x.op === 'context' && x.id) {
    var oldRow = results.get(x.id)
    if (oldRow) {
      check(oldRow.key === p.key && oldRow.participantId === p.participantId)
      return { duplicate: true }
    }
  }
  return { person: p, cfg: cfg, now: now }
}
function doPost(e) {
  var response, lock
  try {
    var x = JSON.parse(e.postData.contents)
    var secret = PropertiesService.getScriptProperties().getProperty(
      'GOOGLE_SCRIPT_SECRET',
    )
    if (!secret || secret.length < 32 || x.secret !== secret)
      throw Error('DENIED')
    lock = LockService.getScriptLock()
    lock.waitLock(20000)
    response = { data: handle_(x) }
    SpreadsheetApp.flush()
  } catch (err) {
    var reason = String(err.message)
    response = {
      error:
        [
          'DENIED',
          'WAIT',
          'IMMUTABLE',
          'CLOCK',
          'SETUP',
          'FULL',
          'PUBLISH',
          'SIZE',
        ].indexOf(reason) >= 0
          ? reason
          : 'STORE',
    }
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock()
  }
  return ContentService.createTextOutput(JSON.stringify(response)).setMimeType(
    ContentService.MimeType.JSON,
  )
}
