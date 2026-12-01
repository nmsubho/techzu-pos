import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { OutletsProvider } from './context/OutletsContext';
import Dashboard from './pages/hq/Dashboard';
import MenuItemDetail from './pages/hq/MenuItemDetail';
import MenuItems from './pages/hq/MenuItems';
import Outlets from './pages/hq/Outlets';
import Inventory from './pages/outlet/Inventory';
import PointOfSale from './pages/outlet/PointOfSale';
import SalesHistory from './pages/outlet/SalesHistory';

const App = () => (
    <OutletsProvider>
        <Routes>
            <Route element={<Layout />}>
                <Route index element={<Navigate to="/hq" replace />} />
                <Route path="hq" element={<Dashboard />} />
                <Route path="hq/menu" element={<MenuItems />} />
                <Route path="hq/menu/:menuItemId" element={<MenuItemDetail />} />
                <Route path="hq/outlets" element={<Outlets />} />
                <Route path="outlet/:outletId" element={<Navigate to="pos" replace />} />
                <Route path="outlet/:outletId/pos" element={<PointOfSale />} />
                <Route path="outlet/:outletId/inventory" element={<Inventory />} />
                <Route path="outlet/:outletId/sales" element={<SalesHistory />} />
                <Route path="*" element={<Navigate to="/hq" replace />} />
            </Route>
        </Routes>
    </OutletsProvider>
);

export default App;
