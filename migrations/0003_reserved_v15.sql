-- hamfirst D1 migration 0003 — v1.5 预留表（本地日志同步/订阅；本阶段零读写，列定义按 PRD v0.4 §4.1 定稿）
-- 纪律：预留=建表占位防后续漂移；R8.1 代码不触碰这些表。

CREATE TABLE qsos (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id           INTEGER NOT NULL REFERENCES users(id),
  station_callsign  TEXT,
  callsign          TEXT NOT NULL,
  qso_date          TEXT NOT NULL,           -- YYYYMMDD
  time_on           TEXT NOT NULL,           -- HHMMSS
  time_off          TEXT,
  band              TEXT NOT NULL,
  freq              REAL,
  mode              TEXT NOT NULL,
  rst_sent          TEXT,
  rst_rcvd          TEXT,
  gridsquare        TEXT,
  my_gridsquare     TEXT,
  tx_pwr            REAL,
  comments          TEXT,
  pota_ref          TEXT,
  source            TEXT NOT NULL CHECK (source IN ('manual','quick','voice','import')),
  client_uid        TEXT,                    -- 幂等键（客户端生成 UUID）
  extra             TEXT,                    -- ADIF 扩展字段 JSON 文本
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, callsign, qso_date, time_on, band),
  UNIQUE (user_id, client_uid)
);
CREATE INDEX idx_qsos_user_date ON qsos(user_id, qso_date DESC);
CREATE INDEX idx_qsos_user_band ON qsos(user_id, band);

CREATE TABLE sync_state (
  id               INTEGER PRIMARY KEY,
  user_id          INTEGER NOT NULL REFERENCES users(id),
  qso_id           INTEGER NOT NULL REFERENCES qsos(id),
  service          TEXT NOT NULL CHECK (service IN ('lotw','qrz','eqsl','clublog')),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','sent','confirmed','duplicate','failed')),
  remote_ref       TEXT,
  last_attempt_at  TEXT,
  next_attempt_at  TEXT,
  retry_count      INTEGER NOT NULL DEFAULT 0,
  error_code       TEXT,
  confirmed_at     TEXT,
  UNIQUE (qso_id, service)                   -- 每 QSO×每服务一行；POTA 无行（导出制）
);
CREATE INDEX idx_sync_pending ON sync_state(service, status) WHERE status IN ('pending','failed');

CREATE TABLE credentials (
  id                INTEGER PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES users(id),
  service           TEXT NOT NULL CHECK (service IN ('lotw','qrz','eqsl','clublog')),
  secret_ciphertext TEXT NOT NULL,           -- AES-256-GCM 密文 base64
  key_version       INTEGER NOT NULL DEFAULT 1,
  meta              TEXT,
  created_at        TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, service)
);

CREATE TABLE journeys (
  id                    INTEGER PRIMARY KEY,
  user_id               INTEGER NOT NULL UNIQUE REFERENCES users(id),
  exam_level            TEXT NOT NULL CHECK (exam_level IN ('technician','general','extra')),
  callsign              TEXT,
  callsign_watch_status TEXT NOT NULL DEFAULT 'waiting'
                        CHECK (callsign_watch_status IN ('waiting','found')),
  current_step          INTEGER NOT NULL DEFAULT 0,
  milestones            TEXT NOT NULL DEFAULT '{}',
  day_index             INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE subscriptions (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER NOT NULL UNIQUE REFERENCES users(id),
  tier         TEXT NOT NULL CHECK (tier IN ('basic','pro')),
  billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly','yearly')),
  waffo_sub_id TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL CHECK (status IN ('active','canceled','past_due')),
  auto_renew   INTEGER NOT NULL DEFAULT 1,   -- 付款页勾选框留痕（PRD §3.5）
  period_end   TEXT NOT NULL,
  canceled_at  TEXT
);

CREATE TABLE voice_usage (
  user_id      INTEGER NOT NULL REFERENCES users(id),
  period       TEXT NOT NULL,                -- 'YYYY-MM'
  minutes_used REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, period)
);

CREATE TABLE webhook_events (                 -- Waffo webhook 幂等去重
  id          TEXT PRIMARY KEY,
  event_type  TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
