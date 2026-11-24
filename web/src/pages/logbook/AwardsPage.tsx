import { Layout } from '../../components/layout/Layout'
import { WorkbenchShell } from '../../components/logbook/WorkbenchShell'
import { AWARDS_MOCK } from '../../data/logbook-demo'
import { CloudEntryCard } from './StatsPage'
import { useSEO } from '../../seo'

/**
 * 奖状架 AWARDS（lb2-11/12）：三奖状行（名称 mono+计数行+进度条）。
 * 分子分母为冻结 mock；本地计算（从日志行推导 WAS/DXCC 进度）随
 * R8.7 API 的实体/州解析接入替换。
 * R17.6：云日志未上线 → 页顶 SAMPLE PREVIEW 标注（壳 preview），入口按钮改 Notify me。
 */
export function AwardsPage() {
  useSEO('/logbook/awards/')
  return (
    <Layout>
      <WorkbenchShell title="Progress on the wall." current="/logbook/awards/" preview>
        <section className="card card__pad lb-awards" aria-label="Awards">
          {AWARDS_MOCK.map((a) => (
            <div className="lb-award" key={a.name}>
              <div className="lb-award__head">
                <span className="lb-award__name mono">{a.name}</span>
                <span className="lb-award__line mono">
                  {a.done} / {a.total} {a.line}
                </span>
              </div>
              <div
                className="lb-award__track"
                role="progressbar"
                aria-valuenow={a.done}
                aria-valuemin={0}
                aria-valuemax={a.total}
                aria-label={`${a.name} progress`}
              >
                <span className="lb-award__fill" style={{ width: `${(a.done / a.total) * 100}%` }} />
              </div>
            </div>
          ))}
        </section>

        <CloudEntryCard />
      </WorkbenchShell>
    </Layout>
  )
}
