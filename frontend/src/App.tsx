import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { CreateProjectPage } from './pages/CreateProjectPage';
import { ProjectDetailsPage } from './pages/ProjectDetailsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProjectRouteSelector } from './components/ProjectRouteSelector';
import { ExplorationPage } from './pages/ExplorationPage';
import { TestCasesPage } from './pages/TestCasesPage';
import { TestExecutionPage } from './pages/TestExecutionPage';
import { TestResultsPage } from './pages/TestResultsPage';
import { BugReportsPage } from './pages/BugReportsPage';
import { TestHistoryPage } from './pages/TestHistoryPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/new" element={<CreateProjectPage />} />
          <Route path="/projects/:id" element={<ProjectDetailsPage />} />

          <Route
            path="/exploration"
            element={
              <ProjectRouteSelector
                title="Website Exploration"
                description="Select a project to inspect or run Playwright discovery."
                targetSegment="exploration"
              />
            }
          />
          <Route path="/projects/:id/exploration" element={<ExplorationPage />} />

          <Route
            path="/test-cases"
            element={
              <ProjectRouteSelector
                title="Generated Test Cases"
                description="Select a project to generate or review test cases."
                targetSegment="test-cases"
              />
            }
          />
          <Route path="/projects/:id/test-cases" element={<TestCasesPage />} />

          <Route
            path="/execution"
            element={
              <ProjectRouteSelector
                title="Test Execution"
                description="Select a project to run Playwright tests."
                targetSegment="execute"
              />
            }
          />
          <Route path="/projects/:id/execute" element={<TestExecutionPage />} />

          <Route path="/results" element={<TestResultsPage />} />
          <Route path="/results/:runId" element={<TestResultsPage />} />

          <Route path="/bug-reports" element={<BugReportsPage />} />
          <Route path="/bug-reports/:bugId" element={<BugReportsPage />} />

          <Route
            path="/history"
            element={
              <ProjectRouteSelector
                title="Test History"
                description="Select a project to view historical runs and comparisons."
                targetSegment="history"
              />
            }
          />
          <Route path="/projects/:id/history" element={<TestHistoryPage />} />

          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
