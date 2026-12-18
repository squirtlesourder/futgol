import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { GuestRoute, ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoadingState } from './components/ui';
import { Landing } from './pages/Landing';

// Rutas cargadas bajo demanda: el landing no descarga el escáner QR ni el
// resto de pantallas. Cada import() genera su propio chunk en el build.
const Admin = lazy(() => import('./pages/Admin').then((module) => ({ default: module.Admin })));
const ClanDetail = lazy(() => import('./pages/ClanDetail').then((module) => ({ default: module.ClanDetail })));
const Clans = lazy(() => import('./pages/Clans').then((module) => ({ default: module.Clans })));
const Compare = lazy(() => import('./pages/Compare').then((module) => ({ default: module.Compare })));
const Dashboard = lazy(() => import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })));
const Login = lazy(() => import('./pages/Login').then((module) => ({ default: module.Login })));
const MatchDetail = lazy(() => import('./pages/MatchDetail').then((module) => ({ default: module.MatchDetail })));
const Matches = lazy(() => import('./pages/Matches').then((module) => ({ default: module.Matches })));
const MatchForm = lazy(() => import('./pages/MatchForm').then((module) => ({ default: module.MatchForm })));
const NotFound = lazy(() => import('./pages/NotFound').then((module) => ({ default: module.NotFound })));
const PlayerProfile = lazy(() => import('./pages/PlayerProfile').then((module) => ({ default: module.PlayerProfile })));
const Players = lazy(() => import('./pages/Players').then((module) => ({ default: module.Players })));
const Profile = lazy(() => import('./pages/Profile').then((module) => ({ default: module.Profile })));
const QrValidate = lazy(() => import('./pages/QrValidate').then((module) => ({ default: module.QrValidate })));
const Register = lazy(() => import('./pages/Register').then((module) => ({ default: module.Register })));
const TournamentDetail = lazy(() => import('./pages/TournamentDetail').then((module) => ({ default: module.TournamentDetail })));
const Tournaments = lazy(() => import('./pages/Tournaments').then((module) => ({ default: module.Tournaments })));

export default function App() {
  return (
    <Suspense fallback={<LoadingState label="Cargando Futgool…" />}>
      <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />

      <Route path="/app" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<Dashboard />} />

        <Route path="matches" element={<Matches />} />
        <Route path="matches/new" element={<MatchForm />} />
        <Route path="matches/:id" element={<MatchDetail />} />
        <Route path="matches/:id/edit" element={<MatchForm />} />

        <Route path="players" element={<Players />} />
        <Route path="players/:id" element={<PlayerProfile />} />
        <Route path="compare" element={<Compare />} />

        <Route path="tournaments" element={<Tournaments />} />
        <Route path="tournaments/:id" element={<TournamentDetail />} />

        <Route path="clans" element={<Clans />} />
        <Route path="clans/:id" element={<ClanDetail />} />

        <Route path="qr" element={<QrValidate />} />
        <Route path="profile" element={<Profile />} />
        <Route
          path="admin"
          element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>

      <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
