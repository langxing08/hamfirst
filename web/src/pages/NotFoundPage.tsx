import { Link } from 'react-router-dom'
import { Layout } from '../components/layout/Layout'
import { useSEO } from '../seo'

export function NotFoundPage() {
  useSEO('*')
  return (
    <Layout>
      <div className="page page--tool">
        <header className="tool-hero">
          <p className="eyebrow-tag mono">404</p>
          <h1 className="tool-h1">Page not found</h1>
          <p className="tool-sub">That page isn&rsquo;t built yet — or the address slipped a digit.</p>
        </header>
        <div className="hub-bottom-bar">
          <p>
            Everything that exists is one click away — see the{' '}
            <Link to="/sitemap/" className="study-next__link">
              site map
            </Link>
            .
          </p>
          <Link to="/" className="btn btn--outline btn--sm">
            Back to the homepage →
          </Link>
        </div>
      </div>
    </Layout>
  )
}
