import { Routes, Route } from 'react-router-dom'
import Home from './Home.jsx'
import Login from './Login.jsx'
import Register from './Register.jsx'
import Profile from './Profile.jsx'
import AdminLogin from './AdminLogin.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import DonorRegistration from './DonorRegistration.jsx'
import BloodRequest from './BloodRequest.jsx'
import MyBloodRequests from './MyBloodRequests.jsx'

function App() {
  return (
    <Routes>
      {/* Existing Routes */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/profile" element={<Profile />} />
      <Route
        path="/blood-request"
        element={<BloodRequest />}
      />

      <Route
        path="/my-blood-requests"
        element={<MyBloodRequests />}
      />

      <Route
        path="/donor-registration"
        element={<DonorRegistration />}
      />

      {/* Admin Routes */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin/dashboard" element={<AdminDashboard />} />
    </Routes>
  )
}

export default App
