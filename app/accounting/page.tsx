'use client'

import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { 
  DollarSign, TrendingUp, PieChart, BarChart3, PlusCircle, 
  Trash2, Wallet, Receipt, ArrowDownCircle, Search, Calendar,
  UploadCloud, Image as ImageIcon, X, ExternalLink, Sparkles 
} from 'lucide-react'

const CHART_COLORS = [
  '#1E3A8A', '#2563EB', '#3B82F6', '#60A5FA', '#93C5FD', 
  '#475569', '#64748B', '#0284C7', '#0369A1', '#0B132B'
]

const EXPENSE_CATEGORIES = [
  'Tiền thuê mặt bằng / Kho bãi',
  'Quảng cáo & Marketing',
  'Bao bì, túi zip & đóng gói',
  'Cước vận chuyển / Giao hàng',
  'Lương & Thưởng nhân viên',
  'Điện, nước, internet & tiện ích',
  'Phụ kiện & vật tư shop',
  'Chi phí phát sinh khác'
]

export default function AccountingPage() {
  const [sales, setSales] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const [chartView, setChartView] = useState<'day' | 'week' | 'month' | 'quarter' | 'year'>('month')

  const [expenseForm, setExpenseForm] = useState({
    danh_muc: EXPENSE_CATEGORIES[0],
    so_tien: '',
    ngay_chi: new Date().toLocaleDateString('en-CA'),
    nguoi_chi: '',
    ghi_chu: ''
  })
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptPreview, setReceiptPreview] = useState<string>('')
  const [uploadingReceipt, setUploadingReceipt] = useState(false)
  const [viewingImage, setViewingImage] = useState<string | null>(null)

  const [expenseSearch, setExpenseSearch] = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    const [salesRes, expRes] = await Promise.all([
      supabase.from('sales').select('*, inventory(ten_ao, size, gia_nhap), customers(ho_ten)').order('ngay_ban', { ascending: false }),
      supabase.from('expenses').select('*').order('ngay_chi', { ascending: false })
    ])

    if (salesRes.data) {
      setSales(salesRes.data.filter((s: any) => s.trang_thai_don !== 'BI_BOM'))
    }
    if (expRes.data) {
      setExpenses(expRes.data)
    }
    setLoading(false)
  }

  const financialSummary = useMemo(() => {
    let totalRevenue = 0
    let totalCOGS = 0
    let totalDeposit = 0

    sales.forEach(s => {
      const rev = Number(s.tong_tien) || 0
      const qty = Number(s.so_luong_ban) || 0
      const cost = Number(s.inventory?.gia_nhap) || 0

      totalRevenue += rev
      totalCOGS += (cost * qty)
      totalDeposit += (Number(s.tien_coc) || 0)
    })

    const grossProfit = totalRevenue - totalCOGS
    const totalExpenses = expenses.reduce((acc, exp) => acc + (Number(exp.so_tien) || 0), 0)
    const netProfit = grossProfit - totalExpenses
    const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0

    return { totalRevenue, totalCOGS, grossProfit, totalExpenses, netProfit, netMargin, totalDeposit }
  }, [sales, expenses])

  const timelineData = useMemo(() => {
    const map: { [key: string]: { label: string; revenue: number; orderCount: number; timestamp: number } } = {}

    sales.forEach(s => {
      const date = new Date(s.ngay_ban)
      const rev = Number(s.tong_tien) || 0
      let key = ''
      let label = ''

      if (chartView === 'day') {
        key = date.toLocaleDateString('en-CA')
        label = `${date.getDate()}/${date.getMonth() + 1}`
      } else if (chartView === 'week') {
        const startOfYear = new Date(date.getFullYear(), 0, 1)
        const weekNum = Math.ceil((((date.getTime() - startOfYear.getTime()) / 86400000) + startOfYear.getDay() + 1) / 7)
        key = `${date.getFullYear()}-W${weekNum}`
        label = `T${weekNum} (${date.getFullYear()})`
      } else if (chartView === 'month') {
        key = `${date.getFullYear()}-${date.getMonth() + 1}`
        label = `Thg ${date.getMonth() + 1}/${date.getFullYear().toString().slice(-2)}`
      } else if (chartView === 'quarter') {
        const quarter = Math.floor(date.getMonth() / 3) + 1
        key = `${date.getFullYear()}-Q${quarter}`
        label = `Q${quarter}/${date.getFullYear()}`
      } else if (chartView === 'year') {
        key = `${date.getFullYear()}`
        label = `Năm ${date.getFullYear()}`
      }

      if (!map[key]) {
        map[key] = { label, revenue: 0, orderCount: 0, timestamp: date.getTime() }
      }
      map[key].revenue += rev
      map[key].orderCount += 1
    })

    return Object.values(map).sort((a, b) => a.timestamp - b.timestamp).slice(-12)
  }, [sales, chartView])

  const maxRevenue = useMemo(() => {
    return Math.max(...timelineData.map(d => d.revenue), 1)
  }, [timelineData])

  const productBreakdown = useMemo(() => {
    const productMap: { [key: string]: { name: string; revenue: number; quantity: number } } = {}
    let grandTotal = 0

    sales.forEach(s => {
      const name = s.inventory?.ten_ao || 'Sản phẩm khác'
      const rev = Number(s.tong_tien) || 0
      const qty = Number(s.so_luong_ban) || 0

      if (!productMap[name]) productMap[name] = { name, revenue: 0, quantity: 0 }
      productMap[name].revenue += rev
      productMap[name].quantity += qty
      grandTotal += rev
    })

    const sorted = Object.values(productMap).sort((a, b) => b.revenue - a.revenue)
    const top = sorted.slice(0, 5)
    const others = sorted.slice(5)
    
    if (others.length > 0) {
      top.push({
        name: 'Các mẫu khác',
        revenue: others.reduce((acc, curr) => acc + curr.revenue, 0),
        quantity: others.reduce((acc, curr) => acc + curr.quantity, 0)
      })
    }

    let accumulatedPercent = 0
    return top.map((item, index) => {
      const percent = grandTotal > 0 ? (item.revenue / grandTotal) * 100 : 0
      const offset = accumulatedPercent
      accumulatedPercent += percent

      return {
        ...item,
        percent,
        offset,
        color: CHART_COLORS[index % CHART_COLORS.length]
      }
    })
  }, [sales])

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    const file = e.target.files[0]
    setReceiptFile(file)
    setReceiptPreview(URL.createObjectURL(file))
  }

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!expenseForm.so_tien || Number(expenseForm.so_tien) <= 0) {
      return alert('Vui lòng nhập số tiền chi hợp lệ!')
    }

    setUploadingReceipt(true)
    let receiptUrl = ''

    if (receiptFile) {
      const fileExt = receiptFile.name.split('.').pop()
      const fileName = `expense-${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage
        .from('expense_receipts')
        .upload(fileName, receiptFile)

      if (uploadError) {
        alert('Cảnh báo: Không thể tải ảnh hóa đơn (' + uploadError.message + '). Hệ thống vẫn sẽ lưu phiếu chi.')
      } else {
        const { data: publicData } = supabase.storage.from('expense_receipts').getPublicUrl(fileName)
        receiptUrl = publicData.publicUrl
      }
    }

    const { error } = await supabase.from('expenses').insert([{
      danh_muc: expenseForm.danh_muc,
      so_tien: Number(expenseForm.so_tien),
      ngay_chi: new Date(expenseForm.ngay_chi).toISOString(),
      nguoi_chi: expenseForm.nguoi_chi || 'Quản lý',
      ghi_chu: expenseForm.ghi_chu,
      hinh_anh_hoa_don: receiptUrl || null
    }])

    setUploadingReceipt(false)

    if (!error) {
      alert('Đã ghi nhận chi phí thành công!')
      setExpenseForm({
        danh_muc: EXPENSE_CATEGORIES[0],
        so_tien: '',
        ngay_chi: new Date().toLocaleDateString('en-CA'),
        nguoi_chi: '',
        ghi_chu: ''
      })
      setReceiptFile(null)
      setReceiptPreview('')
      fetchData()
    } else {
      alert('Lỗi book chi phí: ' + error.message)
    }
  }

  const handleDeleteExpense = async (id: any) => {
    if (!confirm('Bạn có chắc chắn muốn xóa phiếu chi này?')) return
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (!error) fetchData()
  }

  const filteredExpenses = expenses.filter(exp => 
    exp.danh_muc.toLowerCase().includes(expenseSearch.toLowerCase()) ||
    (exp.ghi_chu && exp.ghi_chu.toLowerCase().includes(expenseSearch.toLowerCase())) ||
    (exp.nguoi_chi && exp.nguoi_chi.toLowerCase().includes(expenseSearch.toLowerCase()))
  )

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 relative bg-[#F4F6F9] text-[#0B132B] min-h-screen">
      {viewingImage && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-fade-in" onClick={() => setViewingImage(null)}>
          <div className="relative max-w-2xl w-full flex flex-col items-center">
            <button className="absolute -top-12 right-0 text-white hover:text-red-400 transition-colors" onClick={() => setViewingImage(null)}>
              <X size={32} />
            </button>
            <img src={viewingImage} alt="Hóa đơn chứng từ" className="max-h-[85vh] object-contain rounded-2xl shadow-2xl bg-white p-3 border border-slate-700" />
            <a href={viewingImage} target="_blank" rel="noreferrer" className="mt-4 text-white text-xs underline flex items-center gap-1.5 font-medium hover:text-blue-400 transition-colors">
              Mở ảnh gốc trong tab mới <ExternalLink size={14} />
            </a>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#1E3A8A] text-white rounded-2xl shadow-lg shadow-[#1E3A8A]/25 flex items-center justify-center">
            <DollarSign size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0B132B] tracking-tight font-sans">Báo Cáo Kế Toán & Quản Trị Chi Phí</h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Theo dõi dòng tiền, ghi nhận chi phí vận hành (Opex) & đối soát chứng từ hóa đơn</p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-1.5">
          <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Tổng Doanh Thu</span>
          <div className="text-xl font-black text-[#0B132B]">{financialSummary.totalRevenue.toLocaleString('vi-VN')} đ</div>
          <span className="text-[10px] text-slate-500 font-medium">Doanh thu thuần đã chốt</span>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-1.5">
          <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Lợi Nhuận Gộp</span>
          <div className="text-xl font-black text-[#1E3A8A]">+{financialSummary.grossProfit.toLocaleString('vi-VN')} đ</div>
          <span className="text-[10px] text-slate-500 font-medium">Doanh thu - Giá vốn hàng</span>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-1.5">
          <span className="text-red-500 text-[10px] font-bold uppercase tracking-wider block">Chi Phí Đã Book (Opex)</span>
          <div className="text-xl font-black text-red-600">-{financialSummary.totalExpenses.toLocaleString('vi-VN')} đ</div>
          <span className="text-[10px] text-slate-500 font-medium">Tổng các khoản chi shop</span>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-blue-200 shadow-sm space-y-1.5 bg-gradient-to-br from-blue-50/60 to-[#FFFFFF]">
          <span className="text-[#1E3A8A] text-[10px] font-bold uppercase tracking-wider block">Lợi Nhuận Ròng (Net)</span>
          <div className={`text-xl font-black ${financialSummary.netProfit >= 0 ? 'text-[#1E3A8A]' : 'text-red-600'}`}>
            {financialSummary.netProfit.toLocaleString('vi-VN')} đ
          </div>
          <span className="text-[10px] text-[#2563EB] font-bold">Tỷ suất: {financialSummary.netMargin.toFixed(1)}%</span>
        </div>

        <div className="bg-[#FFFFFF] p-5 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-1.5">
          <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Tiền Cọc Đã Thu</span>
          <div className="text-xl font-black text-[#2563EB]">{financialSummary.totalDeposit.toLocaleString('vi-VN')} đ</div>
          <span className="text-[10px] text-slate-500 font-medium">Tiền khách cọc trước</span>
        </div>
      </div>

      {/* Expense Form & Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Form book chi phí */}
        <div className="lg:col-span-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-5 h-fit">
          <div className="border-b border-[#CBD5E1] pb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2 font-sans">
              <Receipt size={18} className="text-red-600" /> Book Chi Phí Vận Hành
            </h2>
            <span className="text-[10px] font-bold bg-red-50 text-red-600 px-2 py-0.5 rounded border border-red-200">Chứng từ kèm theo</span>
          </div>

          <form onSubmit={handleAddExpense} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Danh mục chi phí</label>
              <select 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-bold focus:bg-white focus:outline-none focus:border-red-600 transition-all cursor-pointer"
                value={expenseForm.danh_muc}
                onChange={e => setExpenseForm({ ...expenseForm, danh_muc: e.target.value })}
              >
                {EXPENSE_CATEGORIES.map((cat, idx) => (
                  <option key={idx} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Số tiền chi (VNĐ)</label>
                <input 
                  type="number"
                  min="1000"
                  step="1000"
                  required
                  placeholder="VD: 150000"
                  className="w-full bg-red-50/40 border border-red-200 rounded-xl p-3 text-xs font-black text-red-600 focus:bg-white focus:outline-none"
                  value={expenseForm.so_tien}
                  onChange={e => setExpenseForm({ ...expenseForm, so_tien: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Ngày chi</label>
                <input 
                  type="date"
                  required
                  className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none text-slate-700"
                  value={expenseForm.ngay_chi}
                  onChange={e => setExpenseForm({ ...expenseForm, ngay_chi: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Người chi / Thủ quỹ</label>
              <input 
                type="text"
                placeholder="VD: Admin, Thu ngân A..."
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none"
                value={expenseForm.nguoi_chi}
                onChange={e => setExpenseForm({ ...expenseForm, nguoi_chi: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Ghi chú chi tiết</label>
              <textarea 
                rows={2}
                placeholder="VD: Mua 100 túi zip đóng áo, trả tiền ship..."
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-2.5 text-xs font-medium focus:bg-white focus:outline-none"
                value={expenseForm.ghi_chu}
                onChange={e => setExpenseForm({ ...expenseForm, ghi_chu: e.target.value })}
              />
            </div>

            <div className="border-2 border-dashed border-red-200 bg-red-50/40 p-4 rounded-2xl text-center">
              <label className="block text-xs font-bold text-red-700 mb-2 uppercase tracking-wider">Hóa đơn / Bill chuyển khoản</label>
              {receiptPreview ? (
                <div className="relative inline-block mb-3">
                  <img src={receiptPreview} alt="Receipt preview" className="h-28 object-cover rounded-xl border border-red-200 shadow-md" />
                  <button 
                    type="button" 
                    onClick={() => { setReceiptFile(null); setReceiptPreview('') }}
                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow-md hover:bg-red-700 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="mb-3 text-red-300 flex justify-center"><UploadCloud size={36} /></div>
              )}
              <input type="file" id="receiptUpload" accept="image/*" onChange={handleReceiptFileChange} className="hidden" />
              <label htmlFor="receiptUpload" className="cursor-pointer bg-white border border-red-300 text-red-700 hover:bg-red-50 px-4 py-2 rounded-xl text-xs font-bold inline-block shadow-sm transition-all">
                {receiptPreview ? 'Đổi ảnh khác' : 'Chọn ảnh bill / chứng từ...'}
              </label>
            </div>

            <button 
              type="submit"
              disabled={uploadingReceipt}
              className={`w-full text-white font-bold py-3.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition-all ${uploadingReceipt ? 'bg-slate-400' : 'bg-red-600 hover:bg-red-500 shadow-red-600/25 active:scale-[0.99]'}`}
            >
              {uploadingReceipt ? 'Đang tải hóa đơn & lưu...' : <><PlusCircle size={16} /> GHI NHẬN KHOẢN CHI</>}
            </button>
          </form>
        </div>

        {/* Sổ chi phí table */}
        <div className="lg:col-span-8 bg-[#FFFFFF] rounded-2xl border border-[#CBD5E1] shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 bg-[#F4F6F9] border-b border-[#CBD5E1] flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="font-bold text-[#0B132B] text-xs uppercase tracking-wider flex items-center gap-2 font-sans">
              <ArrowDownCircle size={16} className="text-red-600" /> Sổ Chi Phí Vận Hành ({filteredExpenses.length} khoản)
            </span>
            <div className="relative w-full sm:w-72">
              <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
              <input 
                type="text"
                placeholder="Tìm danh mục, ghi chú, người chi..."
                className="w-full pl-10 pr-3 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-red-600 shadow-sm font-medium transition-all"
                value={expenseSearch}
                onChange={e => setExpenseSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="overflow-x-auto flex-1 max-h-[500px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-4">Ngày chi</th>
                  <th className="p-4">Chứng từ</th>
                  <th className="p-4">Danh mục</th>
                  <th className="p-4">Ghi chú & Người chi</th>
                  <th className="p-4 text-right">Số tiền</th>
                  <th className="p-4 text-center">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map(exp => (
                  <tr key={exp.id} className="hover:bg-[#F4F6F9] transition-colors">
                    <td className="p-4 text-slate-500 font-medium whitespace-nowrap">
                      {new Date(exp.ngay_chi).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="p-4">
                      {exp.hinh_anh_hoa_don ? (
                        <button 
                          onClick={() => setViewingImage(exp.hinh_anh_hoa_don)}
                          className="flex items-center gap-1.5 text-[11px] font-bold text-[#2563EB] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors shadow-sm"
                          title="Xem hóa đơn chứng từ"
                        >
                          <ImageIcon size={14} /> Xem Bill
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">Không có</span>
                      )}
                    </td>
                    <td className="p-4 font-bold text-[#0B132B]">{exp.danh_muc}</td>
                    <td className="p-4 text-slate-600">
                      <div className="font-medium">{exp.ghi_chu || '-'}</div>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">Người chi: {exp.nguoi_chi || 'Quản lý'}</span>
                    </td>
                    <td className="p-4 text-right font-black text-red-600 text-sm whitespace-nowrap">
                      -{Number(exp.so_tien).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-4 text-center">
                      <button onClick={() => handleDeleteExpense(exp.id)} className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors" title="Xóa">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredExpenses.length === 0 && (
                  <tr><td colSpan={6} className="p-12 text-center text-slate-400 font-medium">Chưa có khoản chi phí nào được book.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Timeline Chart */}
        <div className="lg:col-span-7 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#CBD5E1] pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2 font-sans">
                <BarChart3 size={18} className="text-[#1E3A8A]" /> Biểu Đồ Doanh Thu Lịch Sử
              </h2>
              <p className="text-xs text-slate-500">Biến động doanh thu theo các mốc thời gian</p>
            </div>

            <div className="flex bg-[#F4F6F9] p-1 rounded-xl text-xs font-bold self-start sm:self-auto border border-[#CBD5E1]">
              <button onClick={() => setChartView('day')} className={`px-3 py-1.5 rounded-lg transition-all ${chartView === 'day' ? 'bg-[#FFFFFF] text-[#1E3A8A] shadow-sm' : 'text-slate-600'}`}>Ngày</button>
              <button onClick={() => setChartView('week')} className={`px-3 py-1.5 rounded-lg transition-all ${chartView === 'week' ? 'bg-[#FFFFFF] text-[#1E3A8A] shadow-sm' : 'text-slate-600'}`}>Tuần</button>
              <button onClick={() => setChartView('month')} className={`px-3 py-1.5 rounded-lg transition-all ${chartView === 'month' ? 'bg-[#FFFFFF] text-[#1E3A8A] shadow-sm' : 'text-slate-600'}`}>Tháng</button>
              <button onClick={() => setChartView('quarter')} className={`px-3 py-1.5 rounded-lg transition-all ${chartView === 'quarter' ? 'bg-[#FFFFFF] text-[#1E3A8A] shadow-sm' : 'text-slate-600'}`}>Quý</button>
              <button onClick={() => setChartView('year')} className={`px-3 py-1.5 rounded-lg transition-all ${chartView === 'year' ? 'bg-[#FFFFFF] text-[#1E3A8A] shadow-sm' : 'text-slate-600'}`}>Năm</button>
            </div>
          </div>

          <div className="h-64 w-full flex items-end gap-3 pt-6 pb-2 px-2 border-b border-[#CBD5E1]">
            {timelineData.map((d, index) => {
              const heightPercent = maxRevenue > 0 ? (d.revenue / maxRevenue) * 100 : 0
              return (
                <div key={index} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                  <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[11px] rounded-xl py-1.5 px-3 pointer-events-none whitespace-nowrap z-20 shadow-xl border border-slate-800">
                    <div className="font-bold">{d.revenue.toLocaleString('vi-VN')} đ</div>
                    <div className="text-slate-300 text-[10px]">{d.orderCount} đơn hàng</div>
                  </div>

                  <div 
                    className="w-full max-w-[42px] bg-gradient-to-t from-[#1E3A8A] to-[#2563EB] rounded-t-xl transition-all duration-500 group-hover:from-[#1d4ed8] shadow-sm"
                    style={{ height: `${Math.max(heightPercent, 6)}%` }}
                  ></div>

                  <span className="text-[10px] text-slate-500 font-bold mt-2.5 truncate w-full text-center">
                    {d.label}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>Đơn vị tính: VNĐ</span>
            <span>💡 Rê chuột vào từng cột để xem chi tiết doanh thu</span>
          </div>
        </div>

        {/* Pie Breakdown */}
        <div className="lg:col-span-5 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-6">
          <div className="border-b border-[#CBD5E1] pb-4">
            <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2 font-sans">
              <PieChart size={18} className="#1E3A8A" /> Cơ Cấu Doanh Thu Sản Phẩm
            </h2>
            <p className="text-xs text-slate-500">Tỷ trọng đóng góp doanh thu theo từng mẫu áo</p>
          </div>

          <div className="flex flex-col items-center justify-center pt-2">
            <div className="relative w-44 h-44">
              <svg viewBox="0 0 42 42" className="w-full h-full -rotate-90">
                <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="#F1F5F9" strokeWidth="6" />
                {productBreakdown.map((item, idx) => (
                  <circle
                    key={idx}
                    cx="21"
                    cy="21"
                    r="15.91549430918954"
                    fill="transparent"
                    stroke={item.color}
                    strokeWidth="6"
                    strokeDasharray={`${item.percent} ${100 - item.percent}`}
                    strokeDashoffset={-item.offset}
                    className="transition-all duration-700 hover:opacity-80"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">TỔNG ĐÃ BÁN</span>
                <span className="text-sm font-black text-[#0B132B] mt-0.5">
                  {sales.reduce((acc, s) => acc + (Number(s.so_luong_ban) || 0), 0)} áo
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1 max-h-48 overflow-y-auto">
            {productBreakdown.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs p-2 rounded-xl hover:bg-[#F4F6F9] transition-colors">
                <div className="flex items-center gap-2.5 truncate max-w-[190px]">
                  <div className="w-3 h-3 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: item.color }}></div>
                  <span className="font-bold text-[#0B132B] truncate" title={item.name}>{item.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-extrabold text-[#0B132B]">{Number(item.revenue).toLocaleString('vi-VN')} đ</span>
                  <span className="text-slate-400 font-bold ml-1.5">({item.percent.toFixed(1)}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  )
}
