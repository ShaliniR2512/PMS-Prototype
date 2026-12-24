import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { PrimeReactProvider } from 'primereact/api'
import { Launcher } from './launcher/Launcher'
import { EssLayout } from './ess/EssLayout'
import { MyGoalsPage } from './ess/my-goals/MyGoalsPage'
import { TeamPage } from './ess/team/TeamPage'
import { ReviewPage } from './ess/team/ReviewPage'
import { CheckinPage } from './ess/checkin/CheckinPage'
import { MyReviewPage } from './ess/review/MyReviewPage'
import { FeedbackPage } from './ess/feedback/FeedbackPage'
import { LettersPage } from './ess/letters/LettersPage'
import { TeamCheckinsPage } from './ess/team/TeamCheckinsPage'
import { TeamReviewsPage } from './ess/team/TeamReviewsPage'
import { AssessmentPage } from './ess/team/AssessmentPage'
import { CompensationPage } from './ess/team/CompensationPage'
import { ErpLayout } from './erp/ErpLayout'
import { ErpDashboard } from './erp/ErpDashboard'
import { CyclesPage } from './erp/cycles/CyclesPage'
import { CycleSetupPage } from './erp/cycles/CycleSetupPage'
import { TrackerPage } from './erp/cycles/TrackerPage'
import { LibraryPage } from './erp/pages/LibraryPage'
import { PersonasPage } from './erp/pages/PersonasPage'
import { PmsModelPage } from './erp/pages/PmsModelPage'
import { AuditPage } from './erp/pages/AuditPage'
import { UomPage } from './erp/masters/UomPage'
import { DirectionPage } from './erp/masters/DirectionPage'
import { CategoryPage } from './erp/masters/CategoryPage'
import { RatingPage } from './erp/masters/RatingPage'
import { ConfigPage } from './erp/config/ConfigPage'
import { CompetencyPage } from './erp/masters/CompetencyPage'
import { ReviewTrackerPage } from './erp/review/ReviewTrackerPage'
import { CalibrationBoard, CalibrationPage } from './erp/review/CalibrationPage'
import { AppealsPage } from './erp/review/AppealsPage'
import { CompSetupPage } from './erp/comp/CompSetupPage'
import { CompApprovalsPage } from './erp/comp/CompApprovalsPage'
import { CompLettersPage } from './erp/comp/CompLettersPage'
import { FeedbackHost } from './shared/components/feedback'

export default function App() {
  return (
    <PrimeReactProvider value={{ ripple: false }}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Launcher />} />
          <Route path="/ess" element={<EssLayout />}>
            <Route index element={<Navigate to="my-goals" replace />} />
            <Route path="my-goals" element={<MyGoalsPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="team/review/:sheetId" element={<ReviewPage />} />
            <Route path="checkin" element={<CheckinPage />} />
            <Route path="review" element={<MyReviewPage />} />
            <Route path="feedback" element={<FeedbackPage />} />
            <Route path="letters" element={<LettersPage />} />
            <Route path="team/checkins" element={<TeamCheckinsPage />} />
            <Route path="team/reviews" element={<TeamReviewsPage />} />
            <Route path="team/reviews/:id" element={<AssessmentPage />} />
            <Route path="team/compensation" element={<CompensationPage />} />
          </Route>
          <Route path="/erp" element={<ErpLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<ErpDashboard />} />
            <Route path="personas" element={<PersonasPage />} />
            <Route path="cycles" element={<CyclesPage />} />
            <Route path="cycles/:id" element={<CycleSetupPage />} />
            <Route path="tracker" element={<TrackerPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="masters/uom" element={<UomPage />} />
            <Route path="masters/direction" element={<DirectionPage />} />
            <Route path="masters/category" element={<CategoryPage />} />
            <Route path="masters/rating" element={<RatingPage />} />
            <Route path="masters/competency" element={<CompetencyPage />} />
            <Route path="review" element={<ReviewTrackerPage />} />
            <Route path="calibration" element={<CalibrationPage />} />
            <Route path="calibration/:poolId" element={<CalibrationBoard />} />
            <Route path="appeals" element={<AppealsPage />} />
            <Route path="comp/setup" element={<CompSetupPage />} />
            <Route path="comp/approvals" element={<CompApprovalsPage />} />
            <Route path="comp/letters" element={<CompLettersPage />} />
            <Route path="config" element={<Navigate to="goalRules" replace />} />
            <Route path="config/:section" element={<ConfigPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="model" element={<PmsModelPage />} />
            <Route path="*" element={<Navigate to="dashboard" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <FeedbackHost />
    </PrimeReactProvider>
  )
}
