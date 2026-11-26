'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Package, ShoppingCart, Users, Calculator, LogOut, Lock, ShieldCheck, Sparkles } from 'lucide-react'

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<any>(null)
  const [role, setRole] = useState<string>('staff') // Mặc định là staff
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(true)
  
  const pathname = usePathname()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) checkRole(session.user.email)
      else setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) checkRole(session?.user?.email)
      else setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const checkRole = async (userEmail: string | undefined) => {
    if (!userEmail) return
    const { data } = await supabase.from('user_roles').select('role').eq('email', userEmail).single()
    if (data) setRole(data.role)
    setLoading(false)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      alert('Đăng nhập thất bại. Vui lòng kiểm tra lại Email/Mật khẩu!')
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  // 1. MÀN HÌNH CHỜ (Loading)
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F4F6F9] text-[#0B132B] font-medium tracking-wide">
        <div className="flex items-center gap-3">
          <div className="w-5 h-5 border-2 border-[#0B132B] border-t-transparent rounded-full animate-spin"></div>
          <span className="font-mono text-sm uppercase tracking-widest text-[#0B132B]">Đang xác thực hệ thống 1997...</span>
        </div>
      </div>
    )
  }

  // 2. MÀN HÌNH ĐĂNG NHẬP (Login)
  if (!session) {
    return (
      <div 
        className="flex h-screen items-center justify-center bg-cover bg-center relative overflow-hidden bg-[#F4F6F9]"
        style={{ backgroundImage: "url('/bg-login.jpg')" }}
      >
        <div className="absolute inset-0 bg-[#F4F6F9]/90 backdrop-blur-md"></div>
        
        <div className="bg-[#FFFFFF] border border-[#CBD5E1] p-10 rounded-2xl shadow-xl w-full max-w-[420px] relative z-10">
          <div className="flex justify-center mb-6">
            <div className="bg-[#1E3A8A]/10 border border-[#1E3A8A]/20 p-4 rounded-xl text-[#1E3A8A]">
              <ShieldCheck size={32} />
            </div>
          </div>
          
          <div className="text-center mb-8">
            <h1 className="text-2xl font-black text-[#0B132B] tracking-widest uppercase">1997 Retro Shop</h1>
            <p className="text-[#DC2626] text-xs mt-1 font-bold tracking-wider uppercase">Editorial Sports Retail • Admin Portal</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Email đăng nhập</label>
              <input 
                required 
                type="email" 
                placeholder="admin@1997.com" 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-sm text-[#0B132B] placeholder-stone-400 focus:outline-none focus:border-[#1E3A8A] focus:ring-1 focus:ring-[#1E3A8A] transition-all" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Mật khẩu</label>
              <input 
                required 
                type="password" 
                placeholder="••••••••" 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-sm text-[#0B132B] placeholder-stone-400 focus:outline-none focus:border-[#1E3A8A] focus:ring-1 focus:ring-[#1E3A8A] transition-all" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
              />
            </div>
            <button 
              type="submit" 
              className="w-full bg-[#1E3A8A] hover:bg-[#1d4ed8] active:scale-[0.99] text-[#FFFFFF] py-3.5 rounded-xl font-bold text-xs tracking-widest uppercase shadow-lg shadow-[#1E3A8A]/25 transition-all mt-2"
            >
              ĐĂNG NHẬP HỆ THỐNG
            </button>
          </form>
        </div>
      </div>
    )
  }

  // 3. MÀN HÌNH HỆ THỐNG CHÍNH (Đã đăng nhập) - Sidebar mảnh 64px, hover mở rộng
  const isAdminRoute = pathname === '/' || pathname === '/inventory' || pathname === '/accounting'
  const isBlocked = role === 'staff' && isAdminRoute

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F6F9] text-[#0B132B]">
      
      {/* Sidebar điều hướng: Thanh biểu tượng mảnh (64px = w-16), hover mở rộng (w-72) */}
      <aside className="w-16 hover:w-72 transition-all duration-300 ease-in-out bg-[#0B132B] text-white flex flex-col shadow-2xl z-30 border-r border-[#1E3A8A]/30 overflow-hidden group h-screen sticky top-0 shrink-0">
        
        {/* Logo & Brand Header */}
        <div className="p-4 border-b border-[#1E3A8A]/30 flex items-center gap-3 min-w-[288px]">
          <div className="w-8 h-8 rounded-lg bg-[#DC2626] flex items-center justify-center font-black text-white shadow-md shrink-0">
            97
          </div>
          <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">
            <div className="font-black tracking-wider text-slate-100 text-sm">1997 RETRO</div>
            <div className="text-[9px] text-[#DC2626] font-bold uppercase tracking-widest">Sports Retail Workspace</div>
          </div>
        </div>
        
        {/* Nav Links */}
        <nav className="flex-1 p-3 space-y-6 overflow-y-auto overflow-x-hidden">
          <div>
            <p className="text-[9px] font-bold text-slate-400 mb-2 px-1 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap">Nghiệp vụ Bán hàng</p>
            <div className="space-y-1">
              <Link 
                href="/sales" 
                title="Sales (POS)"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${pathname === '/sales' ? 'bg-[#2563EB] text-white shadow-md' : 'text-slate-300 hover:text-white hover:bg-[#1E3A8A]'}`}
              >
                <ShoppingCart size={18} className="shrink-0 text-slate-300" /> 
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Sales (POS)</span>
              </Link>
              <Link 
                href="/customers" 
                title="Khách hàng"
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${pathname === '/customers' ? 'bg-[#2563EB] text-white shadow-md' : 'text-slate-300 hover:text-white hover:bg-[#1E3A8A]'}`}
              >
                <Users size={18} className="shrink-0 text-slate-300" /> 
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Khách hàng</span>
              </Link>
            </div>
          </div>
          
          {/* Chuyên mục riêng cho Admin */}
          {role === 'admin' && (
            <div>
              <p className="text-[9px] font-bold text-slate-400 mb-2 px-1 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap">Quản trị Hệ thống</p>
              <div className="space-y-1">
                <Link 
                  href="/" 
                  title="Dashboard"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${pathname === '/' ? 'bg-[#2563EB] text-white shadow-md' : 'text-slate-300 hover:text-white hover:bg-[#1E3A8A]'}`}
                >
                  <LayoutDashboard size={18} className="shrink-0 text-slate-300" /> 
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Dashboard</span>
                </Link>
                <Link 
                  href="/inventory" 
                  title="Tồn kho"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${pathname === '/inventory' ? 'bg-[#2563EB] text-white shadow-md' : 'text-slate-300 hover:text-white hover:bg-[#1E3A8A]'}`}
                >
                  <Package size={18} className="shrink-0 text-slate-300" /> 
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Tồn kho</span>
                </Link>
                <Link 
                  href="/accounting" 
                  title="Kế toán"
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${pathname === '/accounting' ? 'bg-[#2563EB] text-white shadow-md' : 'text-slate-300 hover:text-white hover:bg-[#1E3A8A]'}`}
                >
                  <Calculator size={18} className="shrink-0 text-slate-300" /> 
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Kế toán</span>
                </Link>
              </div>
            </div>
          )}
        </nav>

        {/* Thông tin User & Đăng xuất */}
        <div className="p-3 border-t border-[#1E3A8A]/30 bg-[#070e1e] min-w-[288px]">
          <div className="flex items-center gap-3 mb-2.5 p-2 bg-[#0B132B] rounded-xl border border-[#1E3A8A]/40">
            <div className="w-8 h-8 rounded-lg bg-[#1E3A8A] flex items-center justify-center font-bold text-white border border-blue-400/30 shrink-0 text-xs">
              {role === 'admin' ? 'A' : 'S'}
            </div>
            <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden flex-1">
              <div className="text-xs font-bold text-slate-100 truncate">{session.user.email}</div>
              <div className="text-[9px] text-[#DC2626] font-extrabold uppercase tracking-wider">{role === 'admin' ? 'Quản lý (Admin)' : 'Nhân viên (Staff)'}</div>
            </div>
          </div>
          <button 
            onClick={handleLogout} 
            title="Đăng xuất hệ thống"
            className="w-full flex items-center justify-center gap-2 bg-[#0B132B] hover:bg-rose-950/50 text-rose-400 p-2.5 rounded-xl text-xs font-bold transition-all border border-rose-500/30 hover:border-rose-500"
          >
            <LogOut size={15} className="shrink-0 text-rose-400" /> 
            <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap overflow-hidden">Đăng xuất hệ thống</span>
          </button>
        </div>
      </aside>

      {/* Nội dung chính nhường toàn bộ chiều ngang */}
      <main className="flex-1 overflow-y-auto bg-[#F4F6F9]">
        {isBlocked ? (
           <div className="flex h-full flex-col items-center justify-center text-center p-8 bg-[#F4F6F9]">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#2563EB] mb-4 shadow-sm">
                <Lock size={32} />
              </div>
              <h1 className="text-xl font-extrabold text-[#0B132B] mb-2 font-serif">Truy cập bị từ chối</h1>
              <p className="text-slate-600 text-xs max-w-md">Tài khoản nhân viên (Staff) của bạn không có quyền truy cập vào khu vực quản trị này.</p>
           </div>
        ) : (
          children
        )}
      </main>

    </div>
  )
}
