import { useRef, useState } from 'react'
import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { useLogbook } from '../../components/logbook/useLogbook'
import { TierBadge } from '../../components/ui/Tools'
import { downloadAdif, isDuplicate, parseAdif, type QsoEntry } from '../../lib/logbook'
import { useSEO } from '../../seo'

/**
 * ADIF 导入导出（lb2-5/6）。
 * Export=就地下载（真实 ADIF 3.1.4，不跳页）；Import=PRO 门控 → /pricing/，
 * 拖放解析预览+去重标记在保存前完成（冻结文案口径）。
 * 90 天句=取消后导出窗口的唯一硬承诺句（PRD §10.2），按冻结稿常驻。
 */
export function AdifPage() {
  useSEO('/logbook/adif/')
  const { entries } = useLogbook(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<{ rows: QsoEntry[]; dupCount: number } | null>(null)
  const [parseErr, setParseErr] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const readFile = (file: File) => {
    setParseErr(null)
    const reader = new FileReader()
    reader.onload = () => {
      const rows = parseAdif(String(reader.result ?? ''))
      if (!rows.length) {
        setPreview(null)
        setParseErr('No QSO records found in that file')
        return
      }
      // 去重在保存前：仅标记，不静默丢弃（冻结文案口径）
      const dupCount = rows.filter((r) => entries.some((e) => isDuplicate(e, r))).length
      setPreview({ rows, dupCount })
    }
    reader.readAsText(file)
  }

  return (
    <Layout>
      <WorkbenchShell title="Import & export." current="/logbook/adif/">
        <div className="lb-adif-grid">
          <section className="card card__pad lb-adif-panel" aria-label="Import">
            <h2 className="lb-panel-tag mono">IMPORT</h2>
            <button
              type="button"
              className={`lb-dropzone ${dragOver ? 'is-over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                const f = e.dataTransfer.files[0]
                if (f) readFile(f)
              }}
            >
              Drop your ADIF file here
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".adi,.adif,text/plain"
              className="lb-visually-hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) readFile(f)
              }}
            />
            <p className="lb-adif-note">
              Duplicates are flagged before anything is saved — matched on call, date, time and band.
            </p>

            {parseErr ? <p className="input-error">{parseErr}</p> : null}
            {preview ? (
              <div className="lb-import-preview">
                <p className="mono lb-import-preview__line">
                  PARSED {preview.rows.length} QSOS
                  {preview.dupCount ? ` · ${preview.dupCount} FLAGGED AS DUPLICATES` : ' · NO DUPLICATES'}
                </p>
                <ul className="lb-import-preview__rows mono">
                  {preview.rows.slice(0, 4).map((r) => (
                    <li key={r.id}>
                      {r.dateUtc} {r.timeUtc} · {r.call} · {r.freqMhz} · {r.mode}
                      {entries.some((e) => isDuplicate(e, r)) ? <span className="lb-src lb-src--dup"> DUPLICATE</span> : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <a className="btn btn--outline" href="/pricing/">
              IMPORT ADIF <TierBadge tier="PRO" />
            </a>
          </section>

          <section className="card card__pad lb-adif-panel" aria-label="Export">
            <h2 className="lb-panel-tag mono">EXPORT</h2>
            <p className="lb-adif-note">
              Every entry exports as standard ADIF — a format every logging program reads.
            </p>
            <p className="lb-adif-sub">
              Cancel your subscription and exports stay open for 90 days.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => downloadAdif(entries)}
              disabled={entries.length === 0}
            >
              EXPORT ADIF
            </button>
          </section>
        </div>
      </WorkbenchShell>
    </Layout>
  )
}
