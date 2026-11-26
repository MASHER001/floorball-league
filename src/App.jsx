import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './Login';
import Admin from './Admin';
import Dashboard from './Dashboard';
import Teams from './Teams';
import Players from './Players';
import Fixtures from './Fixtures';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
         <Route path="/" element={<HomePage />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/players" element={<Players />} />
        <Route path="/fixtures" element={<Fixtures />} />
      </Routes>
    </Router>
  );
}

export default App;
