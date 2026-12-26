import { useParams } from 'react-router-dom';

export default function Booking() {
  const { carId } = useParams();
  return <h1>Book Car #{carId}</h1>;
}
