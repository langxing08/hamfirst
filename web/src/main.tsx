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
import { HomePage } from './pages/HomePage'
import { CalculatorsHub } from './pages/calculators/CalculatorsHub'
import { DipolePage } from './pages/calculators/DipolePage'
import { InvertedVPage } from './pages/calculators/InvertedVPage'
import { EfhwPage } from './pages/calculators/EfhwPage'
import { JPolePage } from './pages/calculators/JPolePage'
import { QuarterWavePage } from './pages/calculators/QuarterWavePage'
import { GroundPlanePage } from './pages/calculators/GroundPlanePage'
import { RfExposurePage } from './pages/calculators/RfExposurePage'
import { CoaxLossPage } from './pages/calculators/CoaxLossPage'
import { FrequenciesHub } from './pages/freq/FrequenciesHub'
import { BandPlanPage } from './pages/freq/BandPlanPage'
import { TwoMeterPage } from './pages/freq/TwoMeterPage'
import { SeventyCmPage } from './pages/freq/SeventyCmPage'
import { MorseHub } from './pages/morse/MorseHub'
import { TrainerPage } from './pages/morse/TrainerPage'
import { ChartPage } from './pages/morse/ChartPage'
import { TranslatorPage } from './pages/morse/TranslatorPage'
import { AbbreviationsPage } from './pages/morse/AbbreviationsPage'
import { AlphabetIndexPage } from './pages/morse/AlphabetIndexPage'
import { PhoneticAlphabetPage } from './pages/PhoneticAlphabetPage'
import { PropagationPage } from './pages/PropagationPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PricingPage } from './pages/PricingPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { AccountPage } from './pages/account/AccountPage'
import { SubscriptionPage } from './pages/account/SubscriptionPage'
import { OverviewPage } from './pages/logbook/OverviewPage'
import { NewEntryPage } from './pages/logbook/NewEntryPage'
import { AdifPage } from './pages/logbook/AdifPage'
import { SyncPage } from './pages/logbook/SyncPage'
import { StatsPage } from './pages/logbook/StatsPage'
import { AwardsPage } from './pages/logbook/AwardsPage'
import { First30Page } from './pages/logbook/First30Page'
import { Navigate } from 'react-router-dom'

const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  // —— 计算器簇 ——
  { path: '/calculators/', element: <CalculatorsHub /> },
  { path: '/calculators/dipole/', element: <DipolePage /> },
  { path: '/calculators/inverted-v/', element: <InvertedVPage /> },
  { path: '/calculators/efhw/', element: <EfhwPage /> },
  { path: '/calculators/j-pole/', element: <JPolePage /> },
  { path: '/calculators/quarter-wave-vertical/', element: <QuarterWavePage /> },
  { path: '/calculators/ground-plane/', element: <GroundPlanePage /> },
  { path: '/calculators/rf-exposure/', element: <RfExposurePage /> },
  { path: '/calculators/coax-loss/', element: <CoaxLossPage /> },
  // —— 频率簇 ——
  { path: '/ham-radio/frequencies/', element: <FrequenciesHub /> },
  { path: '/ham-radio/band-plan/', element: <BandPlanPage /> },
  { path: '/ham-radio/frequencies/2-meter/', element: <TwoMeterPage /> },
  { path: '/ham-radio/frequencies/70-centimeter/', element: <SeventyCmPage /> },
  // —— 摩斯簇 ——
  { path: '/morse-code/', element: <MorseHub /> },
  { path: '/morse-code/trainer/', element: <TrainerPage /> },
  { path: '/morse-code/chart/', element: <ChartPage /> },
  { path: '/morse-code/translator/', element: <TranslatorPage /> },
  { path: '/morse-code/abbreviations/', element: <AbbreviationsPage /> },
  { path: '/morse-code/alphabet/', element: <AlphabetIndexPage /> },
  // —— 其他工具 ——
  { path: '/phonetic-alphabet/', element: <PhoneticAlphabetPage /> },
  { path: '/propagation/', element: <PropagationPage /> },
  // —— 定价/付款/账号组（R8.6）——
  { path: '/pricing/', element: <PricingPage /> },
  { path: '/checkout/', element: <CheckoutPage /> },
  { path: '/account/', element: <AccountPage /> },
  { path: '/account/subscription/', element: <SubscriptionPage /> },
  // —— 日志工作台（R8.8；/log/ 旧占位路由 301 承接，跳转注释 v1 §1）——
  { path: '/logbook/', element: <OverviewPage /> },
  { path: '/logbook/new-entry/', element: <NewEntryPage /> },
  { path: '/logbook/adif/', element: <AdifPage /> },
  { path: '/logbook/sync/', element: <SyncPage /> },
  { path: '/logbook/stats/', element: <StatsPage /> },
  { path: '/logbook/awards/', element: <AwardsPage /> },
  { path: '/logbook/first-30-days/', element: <First30Page /> },
  { path: '/log/', element: <Navigate to="/logbook/" replace /> },
  { path: '/log/first-30-days/', element: <Navigate to="/logbook/first-30-days/" replace /> },
  { path: '/log/*', element: <Navigate to="/logbook/" replace /> },
  { path: '*', element: <NotFoundPage /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
