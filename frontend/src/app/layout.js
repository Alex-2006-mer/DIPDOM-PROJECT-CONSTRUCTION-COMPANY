import './globals.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { AuthProvider } from './context/AuthContext';

export const metadata = {
  title: 'СтройПрофи Москва — строительные и отделочные работы',
  description: 'Строительные и отделочные работы в Москве и Московской области.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru">
      <body>
        <AuthProvider>
          <a className="skip-link" href="#content">К содержанию</a>
          <Navbar />
          <main id="content" className="container site-main">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
