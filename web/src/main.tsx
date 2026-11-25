import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/base.css'
import './styles/layout.css'
import './styles/ui.css'
import './styles/home.css'
import './styles/tools.css'
import './styles/pricing.css'
import './styles/logbook.css'
import './styles/docs.css'
import './styles/exam.css'
import './styles/study.css'
import './styles/touch.css'
import { routes } from './routes'

// 路由表见 ./routes.tsx（唯一真源；R17.3 预渲染脚本共用同一张表）
const router = createBrowserRouter(routes)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
