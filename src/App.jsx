import { Routes, Route } from 'react-router-dom'
import Navbar from './pages/Navbar'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import AIPage from './pages/AIPage'
import ProfilePage from './pages/ProfilePage'
import FridgePage from './pages/FridgePage'
import SavedPage from './pages/SavedPage'

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/"         element={<Home />}        />
        <Route path="/login"    element={<Login />}       />
        <Route path="/register" element={<Register />}    />
        <Route path="/ai"       element={<AIPage />}      />
        <Route path="/profile"  element={<ProfilePage />} />
        <Route path="/fridge"   element={<FridgePage />}  />
        <Route path="/saved"    element={<SavedPage />}   />
      </Routes>
    </>
  )
}