import { useEffect, useState } from 'react'
import {
  addEntry as addEntryToStore,
  isFull,
  isDuplicate,
  loadEntries,
  saveEntries,
  type QsoEntry,
} from '../../lib/logbook'
import { fullEntries, sampleEntries } from '../../data/logbook-demo'

/**
 * 本地日志 hook（localStorage 优先）。
 * ?demo=seed|full|empty 仅用于冻结组态截图/演示，不影响真实首访（空态）。
 * R17.6：该参数曾在生产构建同样生效——任何人在 URL 加 ?demo=empty 即可清空本地日志、
 * ?demo=full 覆盖为假数据。现仅在开发构建（import.meta.env.DEV）生效，生产忽略。
 */
const DEV = import.meta.env?.DEV === true

export function useLogbook(demo = true) {
  const [entries, setEntries] = useState<QsoEntry[]>(() => loadEntries())

  useEffect(() => {
    if (!demo || !DEV) return
    const kind = new URLSearchParams(window.location.search).get('demo')
    if (kind === 'seed') {
      const rows = sampleEntries()
      saveEntries(rows)
      setEntries(rows)
    } else if (kind === 'full') {
      const rows = fullEntries()
      saveEntries(rows)
      setEntries(rows)
    } else if (kind === 'empty') {
      saveEntries([])
      setEntries([])
    }
  }, [demo])

  const commit = (next: QsoEntry[]) => {
    saveEntries(next)
    setEntries(next)
  }

  /** 追加一条（新的在前）；已满返回 false（界面层出满额卡） */
  const add = (entry: QsoEntry): boolean => {
    const next = addEntryToStore(entry, entries)
    if (next === null) return false
    commit(next)
    return true
  }

  /** 导入合并：先去重（call+date+time+band），再按剩余额度截断；返回导入结果 */
  const importMany = (
    rows: QsoEntry[],
  ): { added: QsoEntry[]; duplicates: QsoEntry[] } => {
    const duplicates = rows.filter((r) => entries.some((e) => isDuplicate(e, r)))
    const fresh = rows.filter((r) => !entries.some((e) => isDuplicate(e, r)))
    const room = Math.max(0, 50 - entries.length)
    const accepted = fresh.slice(0, room)
    if (accepted.length) commit([...accepted, ...entries])
    return { added: accepted, duplicates }
  }

  const clear = () => commit([])

  return { entries, add, importMany, clear, full: isFull(entries) }
}
