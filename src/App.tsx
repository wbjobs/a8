import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { HomePage } from '@/pages/HomePage';
import { WhiteboardPage } from '@/pages/WhiteboardPage';
import { RoomListPage } from '@/pages/RoomListPage';

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/rooms" element={<RoomListPage />} />
        <Route path="/room/:roomId" element={<WhiteboardPage />} />
      </Routes>
    </Router>
  );
}
