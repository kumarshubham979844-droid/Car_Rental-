import { Link } from 'react-router-dom';

function Navbar() {
  return (
    <header className="navbar">
      <Link to="/">Smart Car Rental</Link>
      <nav>
        <Link to="/cars">Cars</Link>
        <Link to="/my-bookings">My Bookings</Link>
        <Link to="/profile">Profile</Link>
        <Link to="/login">Login</Link>
        <Link to="/register">Register</Link>
        <Link to="/admin/dashboard">Admin</Link>
      </nav>
    </header>
  );
}

export default Navbar;
