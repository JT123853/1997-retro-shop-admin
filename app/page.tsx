'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { 
  TrendingUp, AlertTriangle, ArrowUpRight, ArrowDownRight, Layers, 
  X, Calendar, Search, Download, Clock, Zap, CheckCircle2, AlertCircle, ShieldAlert 
} from 'lucide-react'

export default function DashboardPage() {
  const [sales, setSales] = useState<any[]>([])
  const [inventory, setInventory] = useState<any[]>([])
  const [receipts, setReceipts] = useState<any[]>([])
  
  // Bộ lọc thời gian & Tùy chỉnh ngày
  const [timeRange, setTimeRange] = useState<'all' | 'today' | '7days' | '30days' | 'custom'>('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const [leadTime, setLeadTime] = useState<number>(7)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null)
  const [reconcileNote, setReconcileNote] = useState('')
  const [reconciling, setReconciling] = useState(false)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    const [salesRes, invRes, recRes] = await Promise.all([
      supabase.from('sales').select('*, customers(ho_ten), inventory(ten_ao, size, gia_nhap)').order('ngay_ban', { ascending: false }),
      supabase.from('inventory').select('*').order('created_at', { ascending: false }),
      supabase.from('inventory_receipts').select('*').order('created_at', { ascending: false })
    ])
    if (salesRes.data) setSales(salesRes.data)
    if (invRes.data) setInventory(invRes.data)
    if (recRes.data) setReceipts(recRes.data)
  }

  // LỌC DOANH SỐ THEO THỜI GIAN ĐƯỢC CHỌN
  const validSales = sales.filter(s => {
    if (s.trang_thai_don === 'BI_BOM') return false
    const saleDateStr = new Date(s.ngay_ban).toLocaleDateString('en-CA')
    const saleTime = new Date(s.ngay_ban).getTime()
    const now = new Date().getTime()

    if (timeRange === 'custom') {
      if (startDate && saleDateStr < startDate) return false
      if (endDate && saleDateStr > endDate) return false
      return true
    }

    const diffDays = (now - saleTime) / (1000 * 3600 * 24)
    if (timeRange === 'today') return diffDays <= 1
    if (timeRange === '7days') return diffDays <= 7
    if (timeRange === '30days') return diffDays <= 30
    return true
  })

  // Số ngày hiệu lực tính Velocity
  const effectiveDays = timeRange === 'today' ? 1 
    : timeRange === '7days' ? 7 
    : timeRange === '30days' ? 30 
    : timeRange === 'custom' && startDate && endDate 
      ? Math.max(1, Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 3600 * 24)) + 1)
      : 60

  // TÍNH TOÁN METRICS CHO TỪNG SẢN PHẨM
  const productMetrics = inventory.map(item => {
    const itemIdStr = String(item.id)
    const itemSales = validSales.filter(s => String(s.inventory_id) === itemIdStr)
    const allTimeItemSales = sales.filter(s => s.trang_thai_don !== 'BI_BOM' && String(s.inventory_id) === itemIdStr)
    const bomItemSales = sales.filter(s => s.trang_thai_don === 'BI_BOM' && String(s.inventory_id) === itemIdStr)

    const totalSold = itemSales.reduce((acc, s) => acc + Number(s.so_luong_ban), 0)
    const allTimeSold = allTimeItemSales.reduce((acc, s) => acc + Number(s.so_luong_ban), 0)
    const revenue = itemSales.reduce((acc, s) => acc + Number(s.tong_tien), 0)
    const cogs = totalSold * Number(item.gia_nhap)
    const grossProfit = revenue - cogs
    
    const currentStock = Number(item.so_luong)
    const holdingValue = currentStock * Number(item.gia_nhap)
    
    const itemReceipts = receipts.filter(r => String(r.inventory_id) === itemIdStr)
    const hasReceipts = itemReceipts.length > 0
    const grossIn = itemReceipts
      .filter(r => Number(r.so_luong_nhap) > 0)
      .reduce((acc, r) => acc + Number(r.so_luong_nhap), 0)
    const adjustedOut = itemReceipts
      .filter(r => Number(r.so_luong_nhap) < 0)
      .reduce((acc, r) => acc + Number(r.so_luong_nhap), 0) // số âm hoặc 0
    const netInFromReceipts = grossIn + adjustedOut
    const totalInflow = hasReceipts ? Math.max(netInFromReceipts, 0) : (currentStock + allTimeSold)
    
    const strBase = totalInflow > 0 ? totalInflow : (currentStock + totalSold)
    const str = strBase > 0 ? (totalSold / strBase) * 100 : 0
    const gmroi = holdingValue > 0 ? (grossProfit / holdingValue) : (totalSold > 0 ? 999 : 0)

    const velocityDaily = totalSold / effectiveDays
    const daysPerItem = velocityDaily > 0 ? (1 / velocityDaily) : 0
    const rop = Math.ceil((velocityDaily * leadTime) + (velocityDaily > 0 ? 1 : 0))
    
    let ropStatus: 'OUT' | 'WARNING' | 'SAFE' = 'SAFE'
    if (currentStock === 0) ropStatus = 'OUT'
    else if (currentStock <= rop) ropStatus = 'WARNING'

    return {
      ...item,
      totalSold,
      allTimeSold,
      revenue,
      grossProfit,
      holdingValue,
      str,
      gmroi,
      velocityDaily,
      daysPerItem,
      rop,
      ropStatus,
      totalInflow,
      hasReceipts,
      grossIn,
      adjustedOut,
      netInFromReceipts,
      salesList: itemSales,
      allTimeSalesList: allTimeItemSales,
      bomSalesList: bomItemSales,
      receiptList: itemReceipts
    }
  })

  const selectedAuditItem = selectedAuditId
    ? productMetrics.find(p => String(p.id) === String(selectedAuditId)) || null
    : null

  const handleReconcileGap = async (item: any, diffStock: number) => {
    if (diffStock === 0) return
    setReconciling(true)
    const noteText = reconcileNote.trim() || (
      diffStock < 0
        ? `Bù lịch sử xóa/giảm kho thủ công (${diffStock} áo)`
        : `Bù lịch sử nhập thêm thủ công (+${diffStock} áo)`
    )
    const { error } = await supabase.from('inventory_receipts').insert([{
      inventory_id: item.id,
      ten_ao: item.ten_ao,
      size: item.size,
      so_luong_nhap: diffStock,
      gia_nhap: Number(item.gia_nhap) || 0,
      ghi_chu: `[Bù đối soát] ${noteText}`
    }])
    setReconciling(false)
    if (error) {
      alert('Không thể ghi nhận bù đối soát: ' + error.message)
      return
    }
    setReconcileNote('')
    await fetchDashboardData()
  }

  const topProducts = [...productMetrics].filter(p => p.totalSold > 0).sort((a, b) => b.totalSold - a.totalSold).slice(0, 5)
  const ropAlerts = [...productMetrics].filter(p => p.ropStatus !== 'SAFE').sort((a, b) => a.so_luong - b.so_luong)
  const filteredMetrics = productMetrics.filter(p => 
    p.ten_ao.toLowerCase().includes(searchQuery.toLowerCase()) || 
    p.size.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // XUẤT EXCEL CHUẨN KHOẢNG NGÀY ĐÃ CHỌN
  const handleExportExcel = () => {
    let dateRangeNote = 'Toàn thời gian'
    if (timeRange === 'today') dateRangeNote = 'Hôm nay'
    else if (timeRange === '7days') dateRangeNote = '7 ngày qua'
    else if (timeRange === '30days') dateRangeNote = '30 ngày qua'
    else if (timeRange === 'custom') dateRangeNote = `Từ ${startDate || 'đầu'} đến ${endDate || 'nay'}`

    let csvContent = '\uFEFF' // BOM UTF-8 chống lỗi font tiếng Việt
    csvContent += 'BÁO CÁO QUẢN TRỊ KHO & HIỆU QUẢ VỐN - 1997 RETRO SHOP\n'
    csvContent += `Khoảng thời gian: ${dateRangeNote}\n`
    csvContent += `Ngày xuất báo cáo: ${new Date().toLocaleString('vi-VN')}\n\n`
    csvContent += 'Tên áo,Size,Đã bán (áo),Doanh thu (đ),Giá vốn xuất (đ),Lợi nhuận gộp (đ),Tồn kho (áo),Vốn tồn (đ),Tỷ lệ bán (STR %),GMROI,ROP Cảnh báo,Tình trạng\n'

    productMetrics.forEach(p => {
      const statusText = p.ropStatus === 'OUT' ? 'ĐỨT GÃY' : p.ropStatus === 'WARNING' ? 'CẦN NHẬP' : 'AN TOÀN'
      const cogs = p.totalSold * Number(p.gia_nhap)
      csvContent += `"${p.ten_ao}","${p.size}",${p.totalSold},${p.revenue},${cogs},${p.grossProfit},${p.so_luong},${p.holdingValue},${p.str.toFixed(1)}%,${p.gmroi.toFixed(2)},${p.rop},"${statusText}"\n`
    })

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `Bao_Cao_${dateRangeNote.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 relative bg-[#F4F6F9] text-[#0B132B] min-h-screen">
      
      {/* Header section */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#1E3A8A] text-white rounded-2xl shadow-lg shadow-[#1E3A8A]/25 flex items-center justify-center">
            <TrendingUp size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0B132B] tracking-tight">Dashboard Quản Trị Chiến Lược</h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Phân tích chuỗi cung ứng, hiệu quả vốn & tốc độ quay vòng sản phẩm</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Lọc thời gian */}
          <select 
            className="border border-[#CBD5E1] rounded-xl px-3.5 py-2 text-xs font-bold bg-[#F4F6F9] text-slate-700 shadow-sm focus:outline-none focus:border-[#1E3A8A] transition-all cursor-pointer"
            value={timeRange}
            onChange={(e: any) => setTimeRange(e.target.value)}
          >
            <option value="all">Toàn thời gian</option>
            <option value="today">Hôm nay</option>
            <option value="7days">7 ngày qua</option>
            <option value="30days">30 ngày qua</option>
            <option value="custom">📅 Tùy chỉnh ngày</option>
          </select>

          {/* Ô nhập ngày tùy chỉnh */}
          {timeRange === 'custom' && (
            <div className="flex items-center gap-2 bg-[#F4F6F9] border border-[#CBD5E1] p-1.5 rounded-xl text-xs">
              <input 
                type="date" 
                className="p-1 border border-[#CBD5E1] rounded-lg bg-white"
                value={startDate} 
                onChange={e => setStartDate(e.target.value)} 
              />
              <span className="text-slate-400 font-bold">-</span>
              <input 
                type="date" 
                className="p-1 border border-[#CBD5E1] rounded-lg bg-white"
                value={endDate} 
                onChange={e => setEndDate(e.target.value)} 
              />
            </div>
          )}

          {/* Xuất file Excel */}
          <button 
            onClick={handleExportExcel}
            className="flex items-center gap-2 bg-[#1E3A8A] hover:bg-[#1d4ed8] active:scale-[0.99] text-white px-4 py-2 rounded-xl text-xs font-bold shadow-md shadow-[#1E3A8A]/20 transition-all"
          >
            <Download size={15} /> Xuất Excel
          </button>

          {/* Lead time */}
          <div className="flex items-center gap-2 bg-[#F4F6F9] border border-[#CBD5E1] px-3.5 py-2 rounded-xl shadow-sm text-xs">
            <Clock size={15} className="text-slate-400" />
            <span className="text-slate-600 font-medium">Lead Time:</span>
            <input 
              type="number" 
              min="1" 
              className="w-12 border border-[#CBD5E1] rounded-lg text-center text-xs font-bold p-1 bg-white" 
              value={leadTime} 
              onChange={e => setLeadTime(Math.max(1, Number(e.target.value)))} 
            />
            <span className="text-slate-400">ngày</span>
          </div>
        </div>
      </div>

      {/* TOP BÁN CHẠY & ROP */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Top Sản phẩm */}
        <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-[#CBD5E1] space-y-4">
          <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-3">
            <h2 className="font-bold text-[#0B132B] text-sm flex items-center gap-2">
              <Zap size={18} className="text-[#2563EB]" /> Top Sản Phẩm (Sales Velocity)
            </h2>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Tốc độ tiêu thụ</span>
          </div>
          <div className="space-y-2.5">
            {topProducts.map((p, idx) => (
              <div key={p.id} className="p-3.5 bg-[#F4F6F9] rounded-xl hover:bg-blue-50/40 border border-[#CBD5E1] transition-all">
                <div className="flex justify-between items-center mb-1.5">
                  <span className="font-bold text-[#0B132B] text-xs flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-[#CBD5E1] text-[#0B132B] font-black flex items-center justify-center text-[10px]">#{idx + 1}</span>
                    {p.ten_ao} 
                    <span className="text-[10px] text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded-md">Size {p.size}</span>
                  </span>
                  <span className="font-extrabold text-[#2563EB] text-xs bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">{p.totalSold} áo đã bán</span>
                </div>
                <div className="flex gap-4 text-[11px] text-slate-500 border-t border-[#CBD5E1] pt-2">
                  <span>⏱ TB: <b className="text-slate-700">{p.daysPerItem > 0 ? p.daysPerItem.toFixed(1) : 0} ngày/áo</b></span>
                  <span>📦 Tốc độ: <b className="text-slate-700">{p.velocityDaily.toFixed(2)} áo/ngày</b></span>
                </div>
              </div>
            ))}
            {topProducts.length === 0 && (
              <p className="text-center text-slate-400 py-8 text-xs font-medium">Chưa có giao dịch bán trong khoảng ngày này.</p>
            )}
          </div>
        </div>

        {/* Cảnh báo ROP */}
        <div className="bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-[#CBD5E1] space-y-4">
          <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-3">
            <h2 className="font-bold text-[#0B132B] text-sm flex items-center gap-2">
              <AlertTriangle size={18} className="text-red-500" /> Cảnh Báo Điểm Đặt Hàng (ROP)
            </h2>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Lead time {leadTime} ngày</span>
          </div>
          <div className="overflow-x-auto max-h-[300px]">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 bg-[#F4F6F9] border-b border-[#CBD5E1] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3">Sản phẩm</th>
                  <th className="p-3 text-center">Tồn / ROP</th>
                  <th className="p-3 text-center">Tình trạng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {ropAlerts.map(p => (
                  <tr key={p.id} className="hover:bg-red-50/30 transition-colors">
                    <td className="p-3 font-medium text-[#0B132B]">
                      <div className="font-bold">{p.ten_ao}</div>
                      <span className="text-slate-400 text-[11px]">Size {p.size}</span>
                    </td>
                    <td className="p-3 text-center font-bold">
                      <span className="text-red-600">{p.so_luong}</span> / {p.rop}
                    </td>
                    <td className="p-3 text-center">
                      {p.ropStatus === 'OUT' ? (
                        <span className="bg-red-100 text-red-800 font-black px-2 py-0.5 rounded text-[10px] border border-red-200 shadow-sm">ĐỨT GÃY</span>
                      ) : (
                        <span className="bg-amber-100 text-amber-800 font-black px-2 py-0.5 rounded text-[10px] border border-amber-200 shadow-sm">CẦN NHẬP</span>
                      )}
                    </td>
                  </tr>
                ))}
                {ropAlerts.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center py-10 text-[#2563EB] font-bold text-xs bg-blue-50/40 rounded-xl">
                      🎉 Tồn kho toàn hệ thống đang ở mức an toàn!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* BẢNG GMROI & STR */}
      <div className="bg-[#FFFFFF] rounded-2xl shadow-sm border border-[#CBD5E1] overflow-hidden">
        <div className="p-5 bg-[#0B132B] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#1E3A8A]/50 border border-blue-500/30 rounded-xl text-blue-400">
              <Layers size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">Hiệu Quả Vốn & Khả Năng Sinh Lời (GMROI & STR)</h2>
              <span className="text-[11px] text-slate-400 italic">💡 Nhấp chuột vào bất kỳ dòng nào để xem đối soát chi tiết Luồng In - Out</span>
            </div>
          </div>
          <div className="relative w-full md:w-72">
            <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
            <input 
              type="text" 
              placeholder="Tìm tên áo hoặc size..." 
              className="w-full pl-10 pr-3 py-2 bg-[#0B132B] border border-[#1E3A8A] rounded-xl text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#2563EB] transition-all font-medium"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-slate-500 uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-4">Sản phẩm / Size</th>
                <th className="p-4 text-center">Tỷ lệ bán (STR)</th>
                <th className="p-4 text-right">Lợi nhuận gộp</th>
                <th className="p-4 text-right">Vốn đang chôn</th>
                <th className="p-4 text-center">Chỉ số GMROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              {filteredMetrics.map(item => (
                <tr 
                  key={item.id} 
                  onClick={() => { setSelectedAuditId(String(item.id)); setReconcileNote('') }}
                  className="hover:bg-blue-50/50 cursor-pointer transition-colors group"
                >
                  <td className="p-4">
                    <div className="font-bold text-[#0B132B] group-hover:text-[#2563EB] flex items-center gap-2 text-xs">
                      {item.ten_ao}
                      <span className="text-[10px] text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                        🔍 Đối soát
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Size: <b className="text-[#0B132B]">{item.size}</b> | Đã bán: <b className="text-[#2563EB]">{item.totalSold} áo</b> | Tồn kho: <b className="text-[#0B132B]">{item.so_luong} áo</b>
                    </div>
                  </td>
                  <td className="p-4 text-center">
                    <div className="font-bold text-[#0B132B]">{item.str.toFixed(0)}%</div>
                    <div className="w-24 bg-[#F4F6F9] h-1.5 rounded-full mx-auto mt-1.5 overflow-hidden border border-[#CBD5E1]">
                      <div className="bg-[#2563EB] h-full rounded-full" style={{ width: `${Math.min(item.str, 100)}%` }}></div>
                    </div>
                  </td>
                  <td className="p-4 text-right font-black text-[#2563EB] text-sm">
                    +{Number(item.grossProfit).toLocaleString('vi-VN')} đ
                  </td>
                  <td className="p-4 text-right font-semibold text-slate-600">
                    {Number(item.holdingValue).toLocaleString('vi-VN')} đ
                  </td>
                  <td className="p-4 text-center">
                    {item.holdingValue === 0 && item.totalSold > 0 ? (
                      <span className="bg-blue-50 text-[#2563EB] text-[10px] font-black px-2.5 py-1 rounded-lg border border-blue-200 shadow-sm">ĐÃ THU HỒI VỐN</span>
                    ) : (
                      <span className="font-black text-[#1E3A8A] bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg text-xs">{item.gmroi.toFixed(2)}x</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL ĐỐI SOÁT IN - OUT */}
      {selectedAuditItem && (() => {
        const grossIn = selectedAuditItem.hasReceipts ? selectedAuditItem.grossIn : (Number(selectedAuditItem.so_luong) + selectedAuditItem.allTimeSold)
        const adjustedOut = selectedAuditItem.adjustedOut // số âm hoặc 0
        const netIn = selectedAuditItem.hasReceipts ? selectedAuditItem.netInFromReceipts : grossIn
        const totalOut = selectedAuditItem.allTimeSold
        const actualStock = Number(selectedAuditItem.so_luong)
        const theoreticalStock = netIn - totalOut
        const diffStock = actualStock - theoreticalStock
        const isMatched = theoreticalStock === actualStock

        return (
          <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
            <div className="bg-[#FFFFFF] rounded-3xl shadow-2xl max-w-4xl w-full p-8 space-y-6 max-h-[90vh] overflow-y-auto border border-[#CBD5E1]">
              <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-4">
                <div>
                  <span className="text-[10px] font-black bg-blue-50 text-[#2563EB] border border-blue-200 px-3 py-1 rounded-full uppercase tracking-wider">
                    BÁO CÁO ĐỐI SOÁT LUỒNG IN - OUT (TOÀN THỜI GIAN)
                  </span>
                  <h3 className="text-xl font-black text-[#0B132B] mt-2">
                    {selectedAuditItem.ten_ao} <span className="text-[#2563EB]">(Size: {selectedAuditItem.size})</span>
                  </h3>
                  {timeRange !== 'all' && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Đối soát tồn kho luôn tính trên toàn bộ lịch sử Nhập/Sửa/Xóa và Bán để đảm bảo khớp số kho hiện tại.
                    </p>
                  )}
                </div>
                <button onClick={() => setSelectedAuditId(null)} className="p-2.5 hover:bg-[#F4F6F9] rounded-full text-slate-400 hover:text-slate-700 transition-colors">
                  <X size={22} />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
                <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-2xl shadow-sm">
                  <span className="text-[10px] font-bold text-[#1E3A8A] uppercase tracking-wider">TỔNG NHẬP (+)</span>
                  <div className="text-2xl font-black text-[#1E3A8A] mt-1">+{grossIn} áo</div>
                </div>
                <div className={`p-4 border rounded-2xl shadow-sm ${adjustedOut < 0 ? 'bg-red-50/60 border-red-200' : 'bg-[#F4F6F9] border-[#CBD5E1]'}`}>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${adjustedOut < 0 ? 'text-red-700' : 'text-slate-500'}`}>ĐIỀU CHỈNH / XÓA</span>
                  <div className={`text-2xl font-black mt-1 ${adjustedOut < 0 ? 'text-red-600' : 'text-slate-500'}`}>{adjustedOut} áo</div>
                </div>
                <div className="p-4 bg-indigo-50/60 border border-indigo-200 rounded-2xl shadow-sm">
                  <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider">TỔNG XUẤT BÁN (OUT)</span>
                  <div className="text-2xl font-black text-indigo-700 mt-1">{totalOut} áo</div>
                </div>
                <div className={`p-4 border rounded-2xl shadow-sm ${isMatched ? 'bg-[#F4F6F9] border-[#CBD5E1]' : 'bg-red-50/60 border-red-200'}`}>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${isMatched ? 'text-slate-600' : 'text-red-800'}`}>TỒN KHO THỰC TẾ</span>
                  <div className={`text-2xl font-black mt-1 ${isMatched ? 'text-[#0B132B]' : 'text-red-600'}`}>{actualStock} áo</div>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border text-xs space-y-3 ${isMatched ? 'bg-blue-50/80 border-blue-200 text-blue-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                <div className="flex items-center gap-3">
                  {isMatched ? (
                    <>
                      <CheckCircle2 size={18} className="text-[#2563EB] shrink-0" />
                      <span>
                        <b>Logic khớp 100%:</b> Nhập (+{grossIn}){adjustedOut !== 0 ? ` + Điều chỉnh/Xóa (${adjustedOut})` : ''} - Bán ({totalOut}) = Tồn kho (<b>{actualStock} áo</b>).
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={18} className="text-amber-600 shrink-0" />
                      <span>
                        <b>Lệch đối soát ({diffStock > 0 ? `+${diffStock}` : diffStock} áo):</b> Nhập (+{grossIn}){adjustedOut !== 0 ? ` + Điều chỉnh/Xóa (${adjustedOut})` : ''} - Bán ({totalOut}) = <b>{theoreticalStock} áo</b>, nhưng kho thực tế có <b>{actualStock} áo</b>. (Thường do lần giảm/xóa tồn kho trước đây chưa được ghi log).
                      </span>
                    </>
                  )}
                </div>

                {!isMatched && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-amber-200/80">
                    <input
                      type="text"
                      placeholder={diffStock < 0 ? `Nhập lý do bù lịch sử xóa/giảm (${diffStock} áo)...` : `Nhập lý do bù lịch sử nhập thêm (+${diffStock} áo)...`}
                      className="flex-1 bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs text-[#0B132B] placeholder-slate-400 focus:outline-none focus:border-amber-500"
                      value={reconcileNote}
                      onChange={e => setReconcileNote(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={reconciling}
                      onClick={() => handleReconcileGap(selectedAuditItem, diffStock)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-400 text-white font-bold rounded-xl text-xs whitespace-nowrap shadow-sm transition-colors"
                    >
                      {reconciling ? 'Đang ghi nhận...' : `Ghi nhận bù (${diffStock > 0 ? `+${diffStock}` : diffStock} áo)`}
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="border border-[#CBD5E1] rounded-2xl p-4 space-y-3 bg-[#F4F6F9]">
                  <h4 className="font-bold text-xs text-[#0B132B] flex items-center justify-between border-b border-[#CBD5E1] pb-2.5 uppercase tracking-wider">
                    <span className="flex items-center gap-2">
                      <ArrowDownRight size={16} className="text-[#2563EB]" /> Biến động Kho (Nhập / Sửa / Xóa)
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">{selectedAuditItem.receiptList.length} log</span>
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {selectedAuditItem.receiptList.map((r: any) => {
                      const qty = Number(r.so_luong_nhap) || 0
                      const isPositive = qty > 0
                      const isNegative = qty < 0
                      return (
                        <div
                          key={r.id}
                          className={`p-3 bg-white border rounded-xl text-xs space-y-1 shadow-sm ${
                            isNegative ? 'border-red-200 bg-red-50/20' : isPositive ? 'border-[#CBD5E1]' : 'border-amber-200 bg-amber-50/20'
                          }`}
                        >
                          <div className="flex justify-between items-center font-bold gap-2">
                            {isPositive ? (
                              <span className="text-[#2563EB] text-xs">+{qty} áo nhập</span>
                            ) : isNegative ? (
                              <span className="text-red-600 text-xs">{qty} áo giảm / xóa kho</span>
                            ) : (
                              <span className="text-amber-700 text-xs">Sửa thông tin SKU</span>
                            )}
                            <span className="text-slate-400 text-[11px] whitespace-nowrap">
                              {new Date(r.created_at).toLocaleDateString('vi-VN')} {new Date(r.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <div className="text-slate-600">Giá vốn: {Number(r.gia_nhap).toLocaleString('vi-VN')} đ</div>
                          <div className="text-slate-500 italic text-[11px]">📝 {r.ghi_chu || 'Nhập kho'}</div>
                        </div>
                      )
                    })}
                    {selectedAuditItem.receiptList.length === 0 && (
                      <div className="p-6 text-center text-slate-400 text-xs italic">Chưa có lịch sử biến động kho.</div>
                    )}
                  </div>
                </div>

                <div className="border border-[#CBD5E1] rounded-2xl p-4 space-y-3 bg-[#F4F6F9]">
                  <h4 className="font-bold text-xs text-[#0B132B] flex items-center justify-between border-b border-[#CBD5E1] pb-2.5 uppercase tracking-wider">
                    <span className="flex items-center gap-2">
                      <ArrowUpRight size={16} className="text-indigo-600" /> Lịch sử Bán hàng (Luồng Out)
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      {selectedAuditItem.allTimeSalesList.length} giao dịch{selectedAuditItem.bomSalesList.length > 0 ? ` • ${selectedAuditItem.bomSalesList.length} bom` : ''}
                    </span>
                  </h4>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {selectedAuditItem.allTimeSalesList.map((s: any) => (
                      <div key={s.id} className="p-3 bg-white border border-[#CBD5E1] rounded-xl text-xs space-y-1 shadow-sm">
                        <div className="flex justify-between font-bold">
                          <span className="text-[#2563EB]">{s.ma_don_hang}</span>
                          <span className="text-indigo-600 font-extrabold text-xs">x{s.so_luong_ban} áo</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>KH: {s.customers?.ho_ten || 'Khách lẻ'}</span>
                          <span>{new Date(s.ngay_ban).toLocaleDateString('vi-VN')}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">Thu ngân: {s.ten_nhan_vien || 'Admin'}</div>
                      </div>
                    ))}
                    {selectedAuditItem.allTimeSalesList.length === 0 && (
                      <div className="p-6 text-center text-slate-400 text-xs italic">Chưa có giao dịch xuất bán.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right border-t border-[#CBD5E1] pt-4">
                <button 
                  onClick={() => setSelectedAuditId(null)} 
                  className="px-6 py-2.5 bg-[#0B132B] hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow-md transition-all"
                >
                  Đóng báo cáo
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
