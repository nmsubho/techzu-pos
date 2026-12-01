import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useOutlets } from '../context/OutletsContext';
import { cx } from '../lib/styles';

const navClass = ({ isActive }: { isActive: boolean }) =>
    cx(
        'rounded-md px-2.5 py-1.5 no-underline',
        isActive ? 'bg-white/10 font-semibold text-white' : 'text-inherit hover:bg-white/5'
    );

const navHeadingClass = 'mb-1.5 text-[0.72rem] uppercase tracking-widest text-[#7f958f]';

const Layout = () => {
    const { outlets } = useOutlets();
    const params = useParams();
    const location = useLocation();
    const navigate = useNavigate();

    const activeOutletId = params.outletId ?? String(outlets.find((o) => o.isActive)?.id ?? '');
    const section = location.pathname.split('/')[3] ?? 'pos';

    return (
        <div className="grid min-h-screen md:grid-cols-[240px_1fr]">
            <aside className="flex flex-col gap-6 bg-sidebar px-4 py-5 text-[#d6e2de] md:sticky md:top-0 md:h-screen">
                <div className="flex items-center gap-2.5">
                    <span
                        className="size-8 rounded-lg bg-accent shadow-[inset_0_-10px_0_rgb(255_255_255/12%)]"
                        aria-hidden="true"
                    />
                    <div>
                        <strong className="block text-white">Techzu POS</strong>
                        <small className="text-[#8fa6a0]">Multi-outlet F&amp;B</small>
                    </div>
                </div>

                <nav aria-label="Headquarters" className="flex flex-col gap-0.5">
                    <p className={navHeadingClass}>Headquarters</p>
                    <NavLink to="/hq" end className={navClass}>
                        Dashboard
                    </NavLink>
                    <NavLink to="/hq/menu" className={navClass}>
                        Master menu
                    </NavLink>
                    <NavLink to="/hq/outlets" className={navClass}>
                        Outlets
                    </NavLink>
                </nav>

                <nav aria-label="Outlet" className="flex flex-col gap-0.5">
                    <p className={navHeadingClass}>Outlet</p>
                    <label>
                        <span className="sr-only">Active outlet</span>
                        <select
                            className="mb-1.5 w-full rounded-lg border border-[#2b443f] bg-[#1d302c] px-2.5 py-2 text-white"
                            value={activeOutletId}
                            onChange={(event) =>
                                navigate(
                                    `/outlet/${event.target.value}/${params.outletId ? section : 'pos'}`
                                )
                            }
                        >
                            {outlets.map((outlet) => (
                                <option
                                    key={outlet.id}
                                    value={outlet.id}
                                    disabled={!outlet.isActive}
                                >
                                    {outlet.name}
                                    {outlet.isActive ? '' : ' (inactive)'}
                                </option>
                            ))}
                        </select>
                    </label>
                    {activeOutletId && (
                        <>
                            <NavLink to={`/outlet/${activeOutletId}/pos`} className={navClass}>
                                Point of sale
                            </NavLink>
                            <NavLink
                                to={`/outlet/${activeOutletId}/inventory`}
                                className={navClass}
                            >
                                Inventory
                            </NavLink>
                            <NavLink to={`/outlet/${activeOutletId}/sales`} className={navClass}>
                                Sales history
                            </NavLink>
                        </>
                    )}
                </nav>
            </aside>
            <main className="flex w-full max-w-330 min-w-0 flex-col gap-5 px-[clamp(1rem,3vw,2.5rem)] py-8">
                <Outlet />
            </main>
        </div>
    );
};

export default Layout;
