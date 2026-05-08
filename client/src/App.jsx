import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Dashboard       from './pages/Dashboard';
import ProcedureEditor from './pages/ProcedureEditor';
import TrainingMode    from './pages/TrainingMode';
import ProductionMode  from './pages/ProductionMode';
import CameraSource    from './pages/CameraSource';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"                   element={<Dashboard />} />
        <Route path="/procedure/:id"      element={<ProcedureEditor />} />
        <Route path="/training/:id"       element={<TrainingMode />} />
        <Route path="/production/:id"     element={<ProductionMode />} />
        <Route path="/camera"             element={<CameraSource />} />
      </Routes>
    </BrowserRouter>
  );
}
