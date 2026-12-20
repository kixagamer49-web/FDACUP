import { Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider } from './lib/DataContext.jsx';
import { Header, Footer } from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Standings from './pages/Standings.jsx';
import Constructors from './pages/Constructors.jsx';
import Cup from './pages/Cup.jsx';
import Races from './pages/Races.jsx';
import RaceDetail from './pages/RaceDetail.jsx';
import Stats from './pages/Stats.jsx';
import Admin from './pages/Admin.jsx';

export default function App() {
  return (
    <DataProvider>
      <div className="app">
        <Header />
        <main style={{ flex: 1 }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/clasificacion" element={<Standings />} />
            <Route path="/constructores" element={<Constructors />} />
            <Route path="/copa" element={<Cup />} />
            <Route path="/carreras" element={<Races />} />
            <Route path="/carreras/:round" element={<RaceDetail />} />
            <Route path="/estadisticas" element={<Stats />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </DataProvider>
  );
}
