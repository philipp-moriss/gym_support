import { createBrowserRouter, Navigate } from 'react-router'
import { AwardsPage } from '@/pages/awards'
import { CoachClientPage } from '@/pages/coach-client'
import { CoachClientsPage } from '@/pages/coach-clients'
import { CoachProfilePage } from '@/pages/coach-profile'
import { JournalPage } from '@/pages/journal'
import { LoginPage } from '@/pages/login'
import { PrivacyPage } from '@/pages/privacy'
import {
  MyFoodsPage,
  NutritionAwardsPage,
  NutritionHistoryPage,
  NutritionPage,
  PhotoFoodPage,
  ProductCheckPage,
  WeightPage,
} from '@/pages/nutrition'
import {
  PlanCyclePage,
  PlanExercisesPage,
  PlanPage,
  PlanRulesPage,
  PlanSchedulePage,
} from '@/pages/plan'
import { ProfilePage } from '@/pages/profile'
import { TodayPage } from '@/pages/today'
import { coachPaths, routes } from '@/shared/config'
import { AppShell } from '@/widgets/app-shell'
import { CoachShell } from '@/widgets/coach-shell'
import { CoachClientScope, ProgramScope, RequireAuth } from './guards'

export const router = createBrowserRouter([
  { path: routes.login, element: <LoginPage /> },
  { path: routes.privacy, element: <PrivacyPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            // «Сегодня» — по программе на сегодня.
            element: <ProgramScope mode="today" />,
            children: [{ path: routes.today, element: <TodayPage /> }],
          },
          {
            // «План» — по открытой программе; область живёт между подстраницами.
            element: <ProgramScope mode="plan" />,
            children: [
              { path: routes.plan, element: <PlanPage /> },
              { path: routes.planExercises, element: <PlanExercisesPage /> },
              { path: routes.planSchedule, element: <PlanSchedulePage /> },
              { path: routes.planCycle, element: <PlanCyclePage /> },
              { path: routes.planRules, element: <PlanRulesPage /> },
            ],
          },
          { path: routes.profile, element: <ProfilePage /> },
          { path: routes.journal, element: <JournalPage /> },
          { path: routes.awards, element: <AwardsPage /> },
          { path: routes.weight, element: <WeightPage /> },
          { path: routes.food, element: <NutritionPage /> },
          { path: routes.foodHistory, element: <NutritionHistoryPage /> },
          { path: routes.foodAwards, element: <NutritionAwardsPage /> },
          { path: routes.foodMine, element: <MyFoodsPage /> },
          { path: routes.foodCheck, element: <ProductCheckPage /> },
          { path: routes.foodPhotoPath, element: <PhotoFoodPage /> },
          // Старые адреса вкладок.
          {
            path: '/journal',
            element: <Navigate to={routes.journal} replace />,
          },
          { path: '/awards', element: <Navigate to={routes.awards} replace /> },
        ],
      },
      {
        // Кабинет тренера: те же страницы «Плана», «Дневника» и «Питания», но клиента.
        element: <CoachShell />,
        children: [
          { path: routes.coach, element: <CoachClientsPage /> },
          { path: routes.coachProfile, element: <CoachProfilePage /> },
          {
            element: <CoachClientScope />,
            children: [
              { path: coachPaths.client, element: <CoachClientPage /> },
              {
                element: <ProgramScope mode="plan" />,
                children: [
                  { path: coachPaths.plan, element: <PlanPage /> },
                  {
                    path: coachPaths.planExercises,
                    element: <PlanExercisesPage />,
                  },
                  {
                    path: coachPaths.planSchedule,
                    element: <PlanSchedulePage />,
                  },
                  { path: coachPaths.planCycle, element: <PlanCyclePage /> },
                  { path: coachPaths.planRules, element: <PlanRulesPage /> },
                ],
              },
              { path: coachPaths.journal, element: <JournalPage /> },
              { path: coachPaths.food, element: <NutritionPage /> },
              {
                path: coachPaths.foodHistory,
                element: <NutritionHistoryPage />,
              },
              {
                path: coachPaths.foodAwards,
                element: <NutritionAwardsPage />,
              },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to={routes.today} replace /> },
])
