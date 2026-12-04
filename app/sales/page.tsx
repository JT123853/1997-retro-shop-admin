'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { supabase } from '../../lib/supabase'
import { ShoppingCart, CheckCircle, Printer, RotateCcw, Trash2, Mail, Search, Calendar, Edit3, X, Sparkles, CreditCard, Truck, Image as ImageIcon, ZoomIn } from 'lucide-react'

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL']
const SIZE_TOKENS = new Set(['xs', 's', 'm', 'l', 'xl', 'xxl', '2xl', '3xl'])

const SEARCH_ALIASES: Record<string, string[]> = {
  barca: ['barca', 'barcelona', 'fcb'],
  mu: ['mu', 'man utd', 'manchester united', 'man united'],
  mc: ['mc', 'man city', 'manchester city'],
  arg: ['arg', 'argentina'],
  real: ['real', 'real madrid', 'rma'],
  liv: ['liv', 'liverpool'],
  ars: ['ars', 'arsenal'],
  juve: ['juve', 'juventus'],
  ita: ['ita', 'italy', 'italia'],
  bra: ['bra', 'brazil', 'brasil'],
  fra: ['fra', 'france', 'phap'],
  ger: ['ger', 'germany', 'duc'],
  esp: ['esp', 'spain', 'tay ban nha'],
  por: ['por', 'portugal', 'bo dao nha'],
  eng: ['eng', 'england', 'anh'],
  ac: ['ac', 'ac milan', 'milan'],
  inter: ['inter', 'inter milan'],
  psg: ['psg', 'paris'],
}

function normalizeSearchText(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

function getSizeRank(size: string): number {
  const idx = SIZE_ORDER.indexOf(String(size || '').toUpperCase().trim())
  return idx === -1 ? 99 : idx
}

export default function SalesPage() {
  const [inventory, setInventory] = useState<any[]>([])
  const [customers, setCustomers] = useState<any[]>([])
  const [salesHistory, setSalesHistory] = useState<any[]>([])
  
  const [cart, setCart] = useState<any[]>([])

  const [productSearchTerm, setProductSearchTerm] = useState('')
  const [selectedSizeFilter, setSelectedSizeFilter] = useState<string>('ALL')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [highlightedIdx, setHighlightedIdx] = useState(0)
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [searchTerm, setSearchTerm] = useState('')
  const [searchDate, setSearchDate] = useState('')

  const [editingOrder, setEditingOrder] = useState<any | null>(null)
  const [editFormData, setEditFormData] = useState({
    ten_nhan_vien: '',
    van_chuyen: '',
    khuyen_mai: 0,
    ghi_chu_giam_gia: '',
    phi_dieu_chinh: 0,
    ly_do_dieu_chinh: '',
    tien_coc: 0,
    ghi_chu_coc_dan_do: ''
  })

  const [isAdmin] = useState(true)

  const [formData, setFormData] = useState({
    customer_id: '', 
    ten_nhan_vien: '', 
    khuyen_mai: 0, 
    ghi_chu_giam_gia: '', 
    phuong_thuc_thanh_toan: 'Chuyển khoản', 
    van_chuyen: 'Ship COD',
    other_shipping: '',
    tien_coc: 0,
    ghi_chu_coc_dan_do: '',
    phi_dieu_chinh: 0,
    ly_do_dieu_chinh: ''
  })

  useEffect(() => { 
    fetchData() 

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const fetchData = async () => {
    const [invRes, custRes, salesRes] = await Promise.all([
      supabase.from('inventory').select('*').gt('so_luong', 0), 
      supabase.from('customers').select('*'),
      supabase.from('sales').select('*, customers(*), inventory(ten_ao, id, size, hinh_anh)').order('ngay_ban', { ascending: false }).limit(200)
    ])
    
    if (invRes.data) setInventory(invRes.data)
    if (custRes.data) setCustomers(custRes.data)
    
    if (salesRes.data) {
      const grouped: any = {}
      salesRes.data.forEach((s: any) => {
        const orderId = s.ma_don_hang || s.id
        if (!grouped[orderId]) {
          grouped[orderId] = {
            ma_don_hang: orderId, 
            ngay_ban: s.ngay_ban, 
            ten_nhan_vien: s.ten_nhan_vien,
            customers: s.customers, 
            customer_id: s.customer_id,
            khuyen_mai: s.khuyen_mai, 
            ghi_chu_giam_gia: s.ghi_chu_giam_gia,
            van_chuyen: s.van_chuyen,
            phuong_thuc_thanh_toan: s.phuong_thuc_thanh_toan,
            tien_coc: Number(s.tien_coc) || 0,
            ghi_chu_coc_dan_do: s.ghi_chu_coc_dan_do || '',
            phi_dieu_chinh: Number(s.phi_dieu_chinh) || 0,
            ly_do_dieu_chinh: s.ly_do_dieu_chinh || '',
            trang_thai_don: s.trang_thai_don, 
            tong_tien_don: 0, 
            items: []
          }
        } else {
          grouped[orderId].phi_dieu_chinh += Number(s.phi_dieu_chinh) || 0
          if (!grouped[orderId].ly_do_dieu_chinh && s.ly_do_dieu_chinh) {
            grouped[orderId].ly_do_dieu_chinh = s.ly_do_dieu_chinh
          }
        }
        grouped[orderId].items.push(s)
        grouped[orderId].tong_tien_don += Number(s.tong_tien)
      })
      setSalesHistory(Object.values(grouped).sort((a: any, b: any) => new Date(b.ngay_ban).getTime() - new Date(a.ngay_ban).getTime()))
    }
  }

  const handleSelectProduct = (product: any) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(c => c.inventory_id === product.id)
      if (existingItem) {
        if (existingItem.so_luong_ban >= product.so_luong) {
          setTimeout(() => alert('Vượt quá số lượng tồn kho!'), 100)
          return prevCart
        }
        return prevCart.map(c => c.inventory_id === product.id ? { ...c, so_luong_ban: c.so_luong_ban + 1 } : c)
      } else {
        return [...prevCart, { 
          inventory_id: product.id, 
          ten_ao: product.ten_ao, 
          size: product.size, 
          hinh_anh: product.hinh_anh || '',
          gia_ban: Number(product.gia_ban), 
          ton_kho: product.so_luong, 
          so_luong_ban: 1 
        }]
      }
    })
    setProductSearchTerm('')
    setHighlightedIdx(0)
    setIsDropdownOpen(false)
  }

  const availableSizes = useMemo(() => {
    const counts: Record<string, number> = {}
    inventory.forEach(item => {
      const sz = String(item.size || '').toUpperCase().trim()
      if (!sz) return
      counts[sz] = (counts[sz] || 0) + 1
    })
    return Object.entries(counts)
      .sort(([a], [b]) => getSizeRank(a) - getSizeRank(b) || a.localeCompare(b))
  }, [inventory])

  const filteredInventory = useMemo(() => {
    const normalizedQuery = normalizeSearchText(productSearchTerm)
    const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : []

    const scored: { item: any; score: number }[] = []

    for (const item of inventory) {
      const normSize = normalizeSearchText(item.size || '')
      if (selectedSizeFilter !== 'ALL' && normSize.toUpperCase() !== selectedSizeFilter) {
        continue
      }

      const normName = normalizeSearchText(item.ten_ao || '')
      const normId = normalizeSearchText(String(item.id || ''))
      const nameWords = normName.split(/[^a-z0-9]+/).filter(Boolean)

      if (tokens.length === 0) {
        scored.push({ item, score: 0 })
        continue
      }

      let score = 0
      let matchedAll = true

      for (const token of tokens) {
        let tokenScore = 0

        if (normId === token) {
          tokenScore = Math.max(tokenScore, 200)
        } else if (normId.includes(token) && token.length >= 3) {
          tokenScore = Math.max(tokenScore, 60)
        }

        if (SIZE_TOKENS.has(token)) {
          if (normSize === token) {
            tokenScore = Math.max(tokenScore, 120)
          } else if (nameWords.includes(token)) {
            tokenScore = Math.max(tokenScore, 40)
          } else if (tokens.length === 1 && normName.includes(token)) {
            tokenScore = Math.max(tokenScore, 15)
          }
        } else {
          const candidates = SEARCH_ALIASES[token] || [token]
          for (const cand of candidates) {
            if (normName.startsWith(cand)) {
              tokenScore = Math.max(tokenScore, 100)
            } else if (nameWords.includes(cand)) {
              tokenScore = Math.max(tokenScore, 80)
            } else if (normName.includes(cand)) {
              tokenScore = Math.max(tokenScore, 50)
            } else if (normSize === cand) {
              tokenScore = Math.max(tokenScore, 70)
            }
          }
        }

        if (tokenScore === 0) {
          matchedAll = false
          break
        }
        score += tokenScore
      }

      if (matchedAll) {
        if (normName.startsWith(normalizedQuery)) score += 90
        scored.push({ item, score })
      }
    }

    return scored
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        const nameCmp = String(a.item.ten_ao || '').localeCompare(String(b.item.ten_ao || ''), 'vi')
        if (nameCmp !== 0) return nameCmp
        return getSizeRank(a.item.size) - getSizeRank(b.item.size)
      })
      .map(s => s.item)
  }, [inventory, productSearchTerm, selectedSizeFilter])

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isDropdownOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsDropdownOpen(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIdx(prev => (filteredInventory.length > 0 ? (prev + 1) % filteredInventory.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIdx(prev => (filteredInventory.length > 0 ? (prev - 1 + filteredInventory.length) % filteredInventory.length : 0))
    } else if (e.key === 'Enter') {
      if (isDropdownOpen && filteredInventory.length > 0) {
        e.preventDefault()
        const target = filteredInventory[Math.min(highlightedIdx, filteredInventory.length - 1)]
        if (target) handleSelectProduct(target)
      }
    } else if (e.key === 'Escape') {
      setIsDropdownOpen(false)
    }
  }

  const subTotal = cart.reduce((acc, item) => acc + (Number(item.gia_ban) * item.so_luong_ban), 0)
  const discountAmount = subTotal * ((Number(formData.khuyen_mai) || 0) / 100)
  const finalTotal = subTotal - discountAmount + (Number(formData.phi_dieu_chinh) || 0)
  const remainingDue = finalTotal - (Number(formData.tien_coc) || 0)

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.customer_id) return alert("Vui lòng chọn khách hàng!")
    if (cart.length === 0) return alert("Giỏ hàng trống!")
    if (formData.phi_dieu_chinh !== 0 && !formData.ly_do_dieu_chinh.trim()) {
      return alert("Bạn đã chỉnh sửa phí/kê giá đơn hàng, vui lòng nhập rõ lý do!")
    }

    const finalShipping = formData.van_chuyen === 'Khác' 
      ? `Khác: ${formData.other_shipping || 'Dịch vụ ngoài'}` 
      : formData.van_chuyen

    const orderId = `DH-${Date.now()}`
    
    const salesInserts = cart.map((item, index) => {
      const itemSub = Number(item.gia_ban) * item.so_luong_ban
      const itemDiscountRatio = (1 - (Number(formData.khuyen_mai) || 0) / 100)
      const itemTotal = (itemSub * itemDiscountRatio) + (index === 0 ? (Number(formData.phi_dieu_chinh) || 0) : 0)

      return {
        ma_don_hang: orderId,
        customer_id: formData.customer_id,
        inventory_id: item.inventory_id,
        so_luong_ban: item.so_luong_ban,
        gia_ban: Number(item.gia_ban),
        khuyen_mai: Number(formData.khuyen_mai) || 0,
        ghi_chu_giam_gia: formData.ghi_chu_giam_gia,
        ten_nhan_vien: formData.ten_nhan_vien,
        tong_tien: itemTotal,
        trang_thai_don: 'THANH_CONG',
        phuong_thuc_thanh_toan: formData.phuong_thuc_thanh_toan,
        van_chuyen: finalShipping,
        tien_coc: index === 0 ? (Number(formData.tien_coc) || 0) : 0,
        ghi_chu_coc_dan_do: formData.ghi_chu_coc_dan_do,
        phi_dieu_chinh: index === 0 ? (Number(formData.phi_dieu_chinh) || 0) : 0,
        ly_do_dieu_chinh: formData.ly_do_dieu_chinh
      }
    })

    const { error } = await supabase.from('sales').insert(salesInserts)
    if (!error) { 
      alert('Chốt đơn thành công!')
      setCart([])
      setFormData({
        ...formData, 
        khuyen_mai: 0, 
        ghi_chu_giam_gia: '', 
        tien_coc: 0, 
        ghi_chu_coc_dan_do: '', 
        phi_dieu_chinh: 0, 
        ly_do_dieu_chinh: '', 
        other_shipping: ''
      })
      fetchData() 
    } else {
      alert('Lỗi: ' + error.message)
    }
  }

  const handleOpenEdit = (order: any) => {
    if (!isAdmin) {
      alert('Chỉ Admin mới có quyền sửa đổi hóa đơn giao dịch!')
      return
    }
    setEditingOrder(order)
    setEditFormData({
      ten_nhan_vien: order.ten_nhan_vien || '',
      van_chuyen: order.van_chuyen || '',
      khuyen_mai: Number(order.khuyen_mai) || 0,
      ghi_chu_giam_gia: order.ghi_chu_giam_gia || '',
      phi_dieu_chinh: Number(order.phi_dieu_chinh) || 0,
      ly_do_dieu_chinh: order.ly_do_dieu_chinh || '',
      tien_coc: Number(order.tien_coc) || 0,
      ghi_chu_coc_dan_do: order.ghi_chu_coc_dan_do || ''
    })
  }

  const handleSaveEditOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingOrder) return

    const discountRatio = 1 - (Number(editFormData.khuyen_mai) || 0) / 100

    try {
      for (let i = 0; i < editingOrder.items.length; i++) {
        const item = editingOrder.items[i]
        const itemSub = Number(item.gia_ban) * item.so_luong_ban
        const itemTotal = (itemSub * discountRatio) + (i === 0 ? Number(editFormData.phi_dieu_chinh) || 0 : 0)

        const { error } = await supabase.from('sales').update({
          ten_nhan_vien: editFormData.ten_nhan_vien,
          van_chuyen: editFormData.van_chuyen,
          khuyen_mai: Number(editFormData.khuyen_mai) || 0,
          ghi_chu_giam_gia: editFormData.ghi_chu_giam_gia,
          phi_dieu_chinh: i === 0 ? Number(editFormData.phi_dieu_chinh) || 0 : 0,
          ly_do_dieu_chinh: editFormData.ly_do_dieu_chinh,
          tien_coc: i === 0 ? Number(editFormData.tien_coc) || 0 : 0,
          ghi_chu_coc_dan_do: editFormData.ghi_chu_coc_dan_do,
          tong_tien: itemTotal
        }).eq('id', item.id)

        if (error) throw error
      }

      alert('Đã cập nhật lại thông tin hóa đơn thành công!')
      setEditingOrder(null)
      fetchData()
    } catch (err: any) {
      alert('Lỗi cập nhật: ' + err.message)
    }
  }

  const handleReturnOrder = async (order: any) => {
    if (order.trang_thai_don !== 'THANH_CONG') return
    if (!confirm('Xác nhận khách bom TOÀN BỘ hóa đơn này? Hệ thống sẽ hoàn áo vào kho.')) return
    await supabase.from('sales').update({ trang_thai_don: 'BI_BOM' }).eq('ma_don_hang', order.ma_don_hang)
    for (const item of order.items) {
      const { data: invData } = await supabase.from('inventory').select('so_luong').eq('id', item.inventory_id).single()
      if (invData) await supabase.from('inventory').update({ so_luong: invData.so_luong + item.so_luong_ban }).eq('id', item.inventory_id)
    }
    alert('Đã hoàn hàng thành công!'); fetchData()
  }

  const handleEmail = (order: any) => {
    const customerEmail = order.customers?.email
    if (!customerEmail) {
      alert('Khách hàng này chưa có email. Vui lòng cập nhật ở mục Khách Hàng!')
      return
    }
    const subject = encodeURIComponent(`Hóa đơn mua hàng - 1997 Retro Shop (${order.ma_don_hang})`)
    let bodyText = `Kính chào ${order.customers?.ho_ten},\n\nCảm ơn bạn đã tin tưởng mua sắm tại 1997 Retro Shop!\n\nTHÔNG TIN ĐƠN HÀNG:\n`
    order.items.forEach((i: any) => {
       bodyText += `- ${i.inventory?.ten_ao} (Size: ${i.inventory?.size || 'N/A'}) x ${i.so_luong_ban} = ${(i.gia_ban * i.so_luong_ban).toLocaleString('vi-VN')} đ\n`
    })
    bodyText += `-----------------------\n`
    if (order.khuyen_mai > 0) bodyText += `Chiết khấu: -${order.khuyen_mai}%\n`
    if (order.phi_dieu_chinh !== 0) bodyText += `Phụ thu / Điều chỉnh: ${order.phi_dieu_chinh > 0 ? '+' : ''}${order.phi_dieu_chinh.toLocaleString('vi-VN')} đ (${order.ly_do_dieu_chinh})\n`
    bodyText += `TỔNG ĐƠN: ${order.tong_tien_don?.toLocaleString('vi-VN')} đ\n`
    if (order.tien_coc > 0) {
      bodyText += `Đã đặt cọc: -${order.tien_coc.toLocaleString('vi-VN')} đ\n`
      bodyText += `CÒN PHẢI THU (COD): ${(order.tong_tien_don - order.tien_coc).toLocaleString('vi-VN')} đ\n`
    }
    bodyText += `Vận chuyển: ${order.van_chuyen}\n`
    if (order.ghi_chu_coc_dan_do) bodyText += `Dặn dò: ${order.ghi_chu_coc_dan_do}\n`
    bodyText += `\nTrân trọng,\n1997 Retro Shop`
    window.location.href = `mailto:${customerEmail}?subject=${subject}&body=${encodeURIComponent(bodyText)}`
  }

  const handlePrint = (order: any) => {
    const receiptWindow = window.open('', '_blank', 'width=400,height=750')
    const printSubTotal = order.items.reduce((acc: number, i: any) => acc + (i.gia_ban * i.so_luong_ban), 0)
    const discountAmt = printSubTotal * (order.khuyen_mai / 100)
    const remaining = order.tong_tien_don - (order.tien_coc || 0)

    const itemsHtml = order.items.map((i: any) => `
      <div style="margin-bottom: 8px;">
        <div style="font-weight: bold; font-size: 13px;">${i.inventory?.ten_ao} - Size: ${i.inventory?.size || 'N/A'}</div>
        <div style="display: flex; justify-content: space-between; font-size: 13px; color: #333;">
          <span>SL: ${i.so_luong_ban} x ${Number(i.gia_ban).toLocaleString('vi-VN')}</span>
          <span>${(i.gia_ban * i.so_luong_ban).toLocaleString('vi-VN')} đ</span>
        </div>
      </div>
    `).join('')

    const html = `
      <html>
      <head>
        <title>Hóa đơn ${order.ma_don_hang}</title>
        <style>
          body { font-family: 'Courier New', Courier, monospace; font-size: 14px; padding: 15px; color: #000; max-width: 80mm; margin: 0 auto; }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .font-bold { font-weight: bold; }
          .divider { border-top: 1px dashed #000; margin: 10px 0; }
        </style>
      </head>
      <body>
        <h2 class="text-center" style="margin-bottom: 5px; font-size: 20px;">1997 RETRO SHOP</h2>
        <p class="text-center" style="margin: 3px 0; font-size: 12px;">Đ/c: 123 Đường Cổ Điển, TP.HCM</p>
        <p class="text-center" style="margin: 3px 0; font-size: 12px;">Hotline: 0987.654.321</p>
        <p class="text-center" style="margin: 3px 0; font-size: 12px;">IG/FB: @1997retro.shop</p>
        
        <div class="divider"></div>
        
        <p class="text-center font-bold" style="font-size: 16px;">HÓA ĐƠN BÁN HÀNG</p>
        <p style="font-size: 12px; margin: 3px 0;"><strong>Mã HĐ:</strong> ${order.ma_don_hang}</p>
        <p style="font-size: 12px; margin: 3px 0;"><strong>Ngày:</strong> ${new Date(order.ngay_ban).toLocaleString('vi-VN')}</p>
        <p style="font-size: 12px; margin: 3px 0;"><strong>Thu ngân:</strong> ${order.ten_nhan_vien || 'Admin'}</p>
        <p style="font-size: 12px; margin: 3px 0;"><strong>Khách hàng:</strong> ${order.customers?.ho_ten} ${order.customers?.so_dien_thoai ? ` - ${order.customers.so_dien_thoai}` : ''}</p>
        <p style="font-size: 12px; margin: 3px 0;"><strong>Vận chuyển:</strong> ${order.van_chuyen}</p>
        
        <div class="divider"></div>
        
        <div style="margin: 10px 0;">
          ${itemsHtml}
        </div>
        
        <div class="divider"></div>
        
        <p class="text-right" style="font-size: 13px; margin: 3px 0;">Tạm tính: ${printSubTotal.toLocaleString('vi-VN')} đ</p>
        ${order.khuyen_mai > 0 ? `<p class="text-right" style="font-size: 13px; margin: 3px 0;">Giảm (${order.khuyen_mai}%): -${discountAmt.toLocaleString('vi-VN')} đ</p>` : ''}
        ${order.phi_dieu_chinh !== 0 ? `<p class="text-right" style="font-size: 13px; margin: 3px 0;">Điều chỉnh: ${order.phi_dieu_chinh > 0 ? '+' : ''}${order.phi_dieu_chinh.toLocaleString('vi-VN')} đ</p>` : ''}
        
        <h3 class="text-right" style="margin: 8px 0; font-size: 17px;">TỔNG ĐƠN: ${order.tong_tien_don?.toLocaleString('vi-VN')} đ</h3>
        
        ${order.tien_coc > 0 ? `
          <p class="text-right" style="font-size: 13px; margin: 3px 0; color: #000;">Đã đặt cọc: -${order.tien_coc.toLocaleString('vi-VN')} đ</p>
          <h3 class="text-right" style="margin: 5px 0; font-size: 18px; color: red;">THU COD: ${remaining.toLocaleString('vi-VN')} đ</h3>
        ` : ''}

        ${order.ghi_chu_coc_dan_do ? `
          <div class="divider"></div>
          <p style="font-size: 11px; margin: 3px 0;"><strong>* Dặn dò:</strong> ${order.ghi_chu_coc_dan_do}</p>
        ` : ''}
        
        <div class="divider"></div>
        
        <p class="text-center" style="margin-top: 12px; font-size: 11px; font-style: italic; line-height: 1.4;">
          Cảm ơn quý khách đã mua sắm tại 1997 Retro Shop!<br/>
          (Hàng mua rồi miễn đổi trả sau 3 ngày)
        </p>
      </body>
      </html>
    `
    if (receiptWindow) {
      receiptWindow.document.write(html)
      receiptWindow.document.close()
      receiptWindow.focus()
      setTimeout(() => { receiptWindow.print(); receiptWindow.close() }, 250)
    }
  }

  const filteredHistory = salesHistory.filter(order => {
    let matchSearch = true
    let matchDate = true

    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      const matchCustomer = order.customers?.ho_ten?.toLowerCase().includes(term)
      const matchOrderId = order.ma_don_hang?.toLowerCase().includes(term)
      const matchProduct = order.items.some((item: any) => item.inventory?.ten_ao?.toLowerCase().includes(term))
      const matchNote = order.ghi_chu_coc_dan_do?.toLowerCase().includes(term)
      matchSearch = !!(matchCustomer || matchOrderId || matchProduct || matchNote)
    }

    if (searchDate) {
      const orderDateStr = new Date(order.ngay_ban).toLocaleDateString('en-CA')
      matchDate = orderDateStr === searchDate
    }

    return matchSearch && matchDate
  })

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 bg-[#F4F6F9] text-[#0B132B] min-h-screen relative">
      {/* MODAL PHÓNG TO ẢNH SKU */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-md"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-2xl w-full flex flex-col items-center" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute -top-11 right-0 text-white hover:text-blue-400 transition-colors"
              title="Đóng ảnh"
            >
              <X size={30} />
            </button>
            <img
              src={previewImage.url}
              alt={previewImage.title}
              className="max-h-[82vh] object-contain rounded-2xl shadow-2xl border border-slate-700 bg-white"
            />
            <div className="mt-3 px-4 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-bold border border-slate-700">
              {previewImage.title}
            </div>
          </div>
        </div>
      )}
      
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#1E3A8A] text-white rounded-xl shadow-md flex items-center justify-center">
            <ShoppingCart size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0B132B] tracking-tight font-sans">POS • Điểm Bán Hàng Thể Thao</h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Hệ thống Bán hàng & Điều phối Đơn • Lên đơn nhanh, quản lý giỏ hàng & theo dõi giao dịch</p>
          </div>
        </div>
        {isAdmin && (
          <span className="bg-blue-50 text-[#2563EB] text-xs font-bold px-3.5 py-1.5 rounded-xl border border-blue-200 shadow-sm">
            🛡 Quyền: Admin (Được sửa đơn)
          </span>
        )}
      </div>

      {/* Grid 2 Cụm Gọn Gàng (Cụm 1: Thông tin & Vận chuyển | Cụm 2: Giỏ hàng, Chiết khấu & Chốt đơn) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* CỤM 1: THÔNG TIN HÓA ĐƠN, VẬN CHUYỂN & TÌM KIẾM SẢN PHẨM */}
        <div className="lg:col-span-5 bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-[#CBD5E1] h-fit space-y-5">
          <h2 className="text-sm font-bold text-[#0B132B] border-b border-[#CBD5E1] pb-3 flex items-center gap-2 uppercase tracking-wider font-sans">
            <CreditCard size={16} className="text-[#2563EB]" /> Cụm 1: Khách Hàng & Giao Vận
          </h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Nhân viên trực</label>
              <input required type="text" className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" value={formData.ten_nhan_vien} onChange={e => setFormData({...formData, ten_nhan_vien: e.target.value})} placeholder="Tên thu ngân" />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Khách hàng</label>
              <select className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-bold focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all cursor-pointer" value={formData.customer_id} onChange={e => setFormData({...formData, customer_id: e.target.value})}>
                <option value="">-- Chọn khách hàng --</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.ho_ten} ({c.so_dien_thoai || 'Không SĐT'})</option>)}
              </select>
            </div>
          </div>
          
          {/* TÌM KIẾM SẢN PHẨM NHANH */}
          <div className="border-t border-[#CBD5E1] pt-4 relative space-y-2.5" ref={dropdownRef}>
            <div className="flex items-center justify-between">
              <label className="block text-[11px] font-bold text-[#2563EB] uppercase tracking-wider">🔍 Tìm kiếm và thêm áo nhanh (SKU)</label>
              <span className="text-[10px] font-semibold text-slate-400">{inventory.length} SKU còn hàng</span>
            </div>

            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder='Gõ tên + size (vd: "barca xl", "arg m10", "italy m")...'
                className="w-full border border-blue-300 rounded-xl pl-10 pr-9 py-2.5 text-xs bg-[#F4F6F9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] font-medium transition-all shadow-sm"
                value={productSearchTerm}
                onFocus={() => setIsDropdownOpen(true)}
                onKeyDown={handleSearchKeyDown}
                onChange={e => {
                  setProductSearchTerm(e.target.value)
                  setHighlightedIdx(0)
                  setIsDropdownOpen(true)
                }}
              />
              {productSearchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setProductSearchTerm('')
                    setHighlightedIdx(0)
                    searchInputRef.current?.focus()
                  }}
                  title="Xóa từ khóa"
                  className="absolute right-2.5 top-2.5 p-0.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-full transition-colors"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* LỌC NHANH THEO SIZE */}
            {availableSizes.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSizeFilter('ALL')
                    setHighlightedIdx(0)
                    setIsDropdownOpen(true)
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                    selectedSizeFilter === 'ALL'
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm'
                      : 'bg-[#F4F6F9] text-slate-600 border-[#CBD5E1] hover:border-blue-300 hover:text-[#1E3A8A]'
                  }`}
                >
                  Tất cả ({inventory.length})
                </button>
                {availableSizes.map(([size, count]) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => {
                      setSelectedSizeFilter(prev => (prev === size ? 'ALL' : size))
                      setHighlightedIdx(0)
                      setIsDropdownOpen(true)
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                      selectedSizeFilter === size
                        ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                        : 'bg-[#F4F6F9] text-slate-600 border-[#CBD5E1] hover:border-blue-300 hover:text-[#2563EB]'
                    }`}
                  >
                    {size} <span className="opacity-75">({count})</span>
                  </button>
                ))}
              </div>
            )}

            {isDropdownOpen && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-[#FFFFFF] border border-[#CBD5E1] rounded-xl shadow-2xl overflow-hidden">
                <div className="px-3 py-1.5 bg-[#F4F6F9] border-b border-[#CBD5E1] flex items-center justify-between text-[10px] text-slate-500 font-semibold">
                  <span>
                    Tìm thấy <b className="text-[#0B132B]">{filteredInventory.length}</b> SKU
                    {selectedSizeFilter !== 'ALL' ? ` (Size ${selectedSizeFilter})` : ''}
                  </span>
                  <span className="hidden sm:inline">↑↓ di chuyển • Enter thêm nhanh</span>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[#CBD5E1]">
                  {filteredInventory.map((item, idx) => {
                    const inCart = cart.find(c => c.inventory_id === item.id)
                    const isHighlighted = idx === highlightedIdx
                    const isLowStock = Number(item.so_luong) <= 2

                    return (
                      <div
                        key={item.id}
                        role="button"
                        tabIndex={-1}
                        onMouseEnter={() => setHighlightedIdx(idx)}
                        onClick={() => handleSelectProduct(item)}
                        className={`w-full text-left p-2.5 flex items-center gap-3 text-xs cursor-pointer transition-colors ${
                          isHighlighted
                            ? 'bg-blue-50/90 border-l-4 border-l-[#2563EB]'
                            : 'hover:bg-[#F4F6F9] border-l-4 border-l-transparent'
                        }`}
                      >
                        {/* ẢNH SKU */}
                        <div className="relative shrink-0 group/img">
                          {item.hinh_anh ? (
                            <>
                              <img
                                src={item.hinh_anh}
                                alt={item.ten_ao}
                                loading="lazy"
                                className="w-12 h-12 object-cover rounded-xl border border-[#CBD5E1] bg-slate-100 shadow-sm"
                              />
                              <button
                                type="button"
                                title="Phóng to xem ảnh áo"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPreviewImage({ url: item.hinh_anh, title: `${item.ten_ao} — Size ${item.size}` })
                                }}
                                className="absolute inset-0 bg-slate-900/45 rounded-xl opacity-0 group-hover/img:opacity-100 flex items-center justify-center text-white transition-opacity"
                              >
                                <ZoomIn size={16} />
                              </button>
                            </>
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-[#CBD5E1] flex items-center justify-center text-slate-400">
                              <ImageIcon size={18} />
                            </div>
                          )}
                        </div>

                        {/* THÔNG TIN SKU */}
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-[#0B132B] leading-snug line-clamp-2">{item.ten_ao}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px]">
                            <span className="font-extrabold text-[#1E3A8A] bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                              Size {item.size}
                            </span>
                            <span className={`font-bold px-1.5 py-0.5 rounded border ${
                              isLowStock
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}>
                              Tồn: {item.so_luong}
                            </span>
                            {inCart && (
                              <span className="font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded">
                                Trong giỏ: {inCart.so_luong_ban}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* GIÁ BÁN */}
                        <div className="text-right shrink-0">
                          <div className="font-extrabold text-[#0B132B] text-xs whitespace-nowrap">
                            {Number(item.gia_ban).toLocaleString('vi-VN')} đ
                          </div>
                          <span className="text-[10px] font-bold text-[#2563EB]">+ Thêm</span>
                        </div>
                      </div>
                    )
                  })}
                  {filteredInventory.length === 0 && (
                    <div className="p-6 text-center space-y-1">
                      <div className="text-xs font-bold text-slate-500">Không tìm thấy áo phù hợp</div>
                      <div className="text-[11px] text-slate-400">Thử gõ ngắn hơn (vd: &quot;barca xl&quot;, &quot;argentina&quot;) hoặc chọn lại &quot;Tất cả&quot; size.</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* PHƯƠNG THỨC GIAO HÀNG */}
          <div className="border-t border-[#CBD5E1] pt-4 space-y-2.5">
            <label className="block text-[11px] font-bold text-[#0B132B] uppercase tracking-wider flex items-center gap-1.5">
              <Truck size={15} className="text-[#2563EB]" /> Phương thức vận chuyển
            </label>
            <select 
              className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-bold focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all cursor-pointer"
              value={formData.van_chuyen}
              onChange={e => setFormData({...formData, van_chuyen: e.target.value})}
            >
              <option value="Ship COD">Ship COD</option>
              <option value="Ship SPX (Shopee Express)">Ship SPX (Shopee Xpress)</option>
              <option value="Ship Viettel Post">Ship Viettel Post</option>
              <option value="Ship J&T Express">Ship J&T Express</option>
              <option value="Nhận tại cửa hàng">Nhận tại cửa hàng</option>
              <option value="Khác">Khác (Dịch vụ ngoài / Hỏa tốc...)</option>
            </select>

            {formData.van_chuyen === 'Khác' && (
              <input 
                type="text" 
                placeholder="Nhập tên dịch vụ vận chuyển ngoài (GHTK, Ahamove...)" 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-2.5 text-xs font-medium mt-1 focus:bg-white focus:outline-none"
                value={formData.other_shipping}
                onChange={e => setFormData({...formData, other_shipping: e.target.value})}
              />
            )}
          </div>

          {/* TIỀN CỌC VÀ DẶN DÒ */}
          <div className="border-t border-[#CBD5E1] pt-4 space-y-3">
            <label className="block text-[11px] font-bold text-[#0B132B] uppercase tracking-wider">Thông tin cọc & Ghi chú dặn dò</label>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Khách đã đặt cọc (VNĐ)</label>
              <input 
                type="number" 
                min="0" 
                step="1000"
                placeholder="0" 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-black text-[#0B132B] focus:bg-white focus:outline-none"
                value={formData.tien_coc || ''}
                onChange={e => setFormData({...formData, tien_coc: Number(e.target.value)})}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Dặn dò đặc biệt / Thông tin ship</label>
              <textarea 
                rows={2}
                placeholder="VD: Cọc 100k qua VCB, giao buổi chiều, cho khách xem hàng..."
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-2.5 text-xs font-medium focus:bg-white focus:outline-none"
                value={formData.ghi_chu_coc_dan_do}
                onChange={e => setFormData({...formData, ghi_chu_coc_dan_do: e.target.value})}
              />
            </div>
          </div>
        </div>

        {/* CỤM 2: GIỎ HÀNG, CHIẾT KHẤU, HIỆU CHỈNH & NÚT CHỐT ĐƠN */}
        <div className="lg:col-span-7 bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-[#CBD5E1] h-fit flex flex-col">
          <h2 className="text-sm font-bold text-[#0B132B] border-b border-[#CBD5E1] pb-3 flex items-center justify-between uppercase tracking-wider font-sans">
            <span>Cụm 2: Giỏ Hàng & Thanh Toán</span>
            <span className="text-xs bg-[#1E3A8A] text-white px-2.5 py-0.5 rounded-lg font-extrabold">{cart.length} món</span>
          </h2>
          
          <div className="flex-1 min-h-[200px] max-h-[300px] overflow-y-auto mt-3">
            {cart.length === 0 ? (
              <div className="text-center py-14 text-slate-400 font-medium text-xs">
                🛒 Giỏ hàng trống. Hãy tìm kiếm và thêm sản phẩm ở cột bên trái.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3">Sản phẩm</th>
                    <th className="p-3 text-center w-20">SL</th>
                    <th className="p-3 text-right w-36">Đơn giá (VNĐ)</th>
                    <th className="p-3 text-right">Thành tiền</th>
                    <th className="p-3 text-center w-12">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD5E1]">
                  {cart.map(c => (
                    <tr key={c.inventory_id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-medium text-[#0B132B]">
                        <div className="flex items-center gap-2.5">
                          {c.hinh_anh ? (
                            <img
                              src={c.hinh_anh}
                              alt={c.ten_ao}
                              onClick={() => setPreviewImage({ url: c.hinh_anh, title: `${c.ten_ao} — Size ${c.size}` })}
                              className="w-10 h-10 object-cover rounded-lg border border-[#CBD5E1] shrink-0 cursor-pointer hover:scale-105 transition-transform"
                              title="Bấm để phóng to ảnh"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-[#CBD5E1] flex items-center justify-center text-slate-400 shrink-0">
                              <ImageIcon size={15} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold leading-snug">{c.ten_ao}</div>
                            <span className="inline-block mt-0.5 text-[10px] text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">Size: {c.size}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        <input 
                          type="number" 
                          min="1" 
                          max={c.ton_kho} 
                          className="w-16 bg-[#F4F6F9] border border-[#CBD5E1] rounded-lg text-center p-1.5 text-xs font-bold text-[#0B132B]" 
                          value={c.so_luong_ban} 
                          onChange={e => setCart(cart.map(item => item.inventory_id === c.inventory_id ? {...item, so_luong_ban: Number(e.target.value)} : item))} 
                        />
                      </td>
                      <td className="p-3 text-right">
                        <input 
                          type="number" 
                          min="0" 
                          step="5000"
                          className="w-32 bg-[#F4F6F9] border border-[#CBD5E1] rounded-lg text-right p-1.5 text-xs font-bold text-[#0B132B] focus:bg-white" 
                          value={c.gia_ban} 
                          onChange={e => setCart(cart.map(item => item.inventory_id === c.inventory_id ? {...item, gia_ban: Number(e.target.value)} : item))} 
                        />
                      </td>
                      <td className="p-3 text-right font-black text-[#0B132B] text-sm">
                        {(Number(c.gia_ban) * c.so_luong_ban).toLocaleString('vi-VN')} đ
                      </td>
                      <td className="p-3 text-center">
                        <button onClick={() => setCart(cart.filter(x => x.inventory_id !== c.inventory_id))} className="p-1.5 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg transition-colors">
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* CHIẾT KHẤU & HIỆU CHỈNH PHỤ PHÍ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
            <div className="bg-[#F4F6F9] p-3 rounded-xl border border-[#CBD5E1] space-y-2">
              <span className="text-[11px] font-bold text-[#0B132B] block">🏷 Chiết khấu & Giảm giá HĐ</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Giảm (%)</label>
                  <input type="number" min="0" max="100" className="w-full bg-white border border-[#CBD5E1] rounded-lg p-2 text-xs font-black text-red-600 focus:outline-none" value={formData.khuyen_mai} onChange={e => setFormData({...formData, khuyen_mai: Number(e.target.value)})} />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Lý do</label>
                  <input type="text" className="w-full bg-white border border-[#CBD5E1] rounded-lg p-2 text-xs font-medium focus:outline-none" value={formData.ghi_chu_giam_gia} onChange={e => setFormData({...formData, ghi_chu_giam_gia: e.target.value})} placeholder="Khách quen..." />
                </div>
              </div>
            </div>

            {/* KHUNG HIỆU CHỈNH GIÁ THEO YÊU CẦU: nền #F8FAFC viền #93C5FD */}
            <div className="bg-[#F8FAFC] p-3 rounded-xl border border-[#93C5FD] space-y-2">
              <span className="text-[11px] font-bold text-[#0B132B] block">⚡ Hiệu chỉnh giá tổng đơn (+/-)</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Số tiền (VNĐ)</label>
                  <input 
                    type="number" 
                    step="5000"
                    placeholder="VD: 30000" 
                    className="w-full bg-white border border-[#93C5FD] rounded-lg p-2 text-xs font-bold text-[#0B132B] focus:outline-none"
                    value={formData.phi_dieu_chinh || ''}
                    onChange={e => setFormData({...formData, phi_dieu_chinh: Number(e.target.value)})}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">Lý do (* Bắt buộc)</label>
                  <input 
                    type="text" 
                    placeholder="Phí ship..." 
                    className="w-full bg-white border border-[#93C5FD] rounded-lg p-2 text-xs font-medium focus:outline-none"
                    value={formData.ly_do_dieu_chinh}
                    onChange={e => setFormData({...formData, ly_do_dieu_chinh: e.target.value})}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* TỔNG KẾT TÀI CHÍNH */}
          <div className="bg-[#F4F6F9] p-4 rounded-xl mt-4 border border-[#CBD5E1] space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Tạm tính hàng:</span> 
              <span className="font-bold text-[#0B132B]">{subTotal.toLocaleString('vi-VN')} đ</span>
            </div>
            {formData.khuyen_mai > 0 && (
              <div className="flex justify-between text-red-600 font-semibold">
                <span>Giảm giá ({formData.khuyen_mai}%):</span> 
                <span>-{discountAmount.toLocaleString('vi-VN')} đ</span>
              </div>
            )}
            {formData.phi_dieu_chinh !== 0 && (
              <div className="flex justify-between text-[#2563EB] font-semibold">
                <span>Hiệu chỉnh / Phụ phí:</span> 
                <span>{formData.phi_dieu_chinh > 0 ? '+' : ''}{Number(formData.phi_dieu_chinh).toLocaleString('vi-VN')} đ</span>
              </div>
            )}
            <div className="flex justify-between items-end border-t border-[#CBD5E1] pt-2.5">
              <span className="font-bold text-[#0B132B] text-sm font-sans">TỔNG ĐƠN HÀNG:</span>
              <span className="text-2xl font-black text-[#0B132B]">{finalTotal.toLocaleString('vi-VN')} đ</span>
            </div>

            {formData.tien_coc > 0 && (
              <>
                <div className="flex justify-between text-[#0B132B] font-semibold pt-1">
                  <span>Khách đã cọc:</span> 
                  <span>-{Number(formData.tien_coc).toLocaleString('vi-VN')} đ</span>
                </div>
                <div className="flex justify-between items-end border-t border-[#CBD5E1] border-dashed pt-2 text-red-600">
                  <span className="font-extrabold text-sm">CẦN THU THÊM (COD):</span>
                  <span className="text-xl font-black">{remainingDue.toLocaleString('vi-VN')} đ</span>
                </div>
              </>
            )}
          </div>

          {/* Nút CHỐT ĐƠN HÀNG hiển thị trực tiếp tổng tiền ngay trên nút bấm */}
          <button 
            onClick={handleCheckout} 
            className="w-full mt-4 bg-[#1E3A8A] hover:bg-[#1d4ed8] active:scale-[0.99] text-white p-4 rounded-2xl font-black text-sm tracking-wider flex justify-center items-center gap-3 transition-all shadow-lg shadow-[#1E3A8A]/25 uppercase font-sans"
          >
            <CheckCircle size={20} className="text-blue-300" /> 
            <span>CHỐT ĐƠN HÀNG • {finalTotal.toLocaleString('vi-VN')} đ</span>
          </button>
        </div>

        {/* LỊCH SỬ HÓA ĐƠN */}
        <div className="lg:col-span-12 bg-[#FFFFFF] rounded-2xl shadow-sm border border-[#CBD5E1] overflow-hidden mt-4">
          <div className="p-4 bg-[#F4F6F9] border-b border-[#CBD5E1] flex flex-col md:flex-row items-center justify-between gap-4">
            <span className="font-bold text-[#0B132B] text-xs uppercase tracking-wider font-sans">Lịch sử Hóa đơn ({filteredHistory.length} đơn)</span>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
              <div className="relative w-full sm:w-72">
                <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Tìm khách, tên áo, mã đơn, dặn dò..." 
                  className="w-full pl-10 pr-3 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs text-[#0B132B] placeholder-slate-400 focus:outline-none focus:border-[#1E3A8A] shadow-sm font-medium transition-all"
                  value={searchTerm} 
                  onChange={(e) => setSearchTerm(e.target.value)} 
                />
              </div>
              <div className="relative w-full sm:w-auto">
                <Calendar size={15} className="absolute left-3.5 top-3 text-slate-400" />
                <input 
                  type="date" 
                  className="w-full pl-10 pr-3 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs text-[#0B132B] font-medium shadow-sm"
                  value={searchDate} 
                  onChange={(e) => setSearchDate(e.target.value)} 
                />
              </div>
              {(searchTerm || searchDate) && (
                <button onClick={() => {setSearchTerm(''); setSearchDate('')}} className="text-xs text-red-500 hover:underline font-bold whitespace-nowrap">Xóa bộ lọc</button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-4">Mã Đơn / Thời Gian</th>
                  <th className="p-4">Khách Hàng & Vận Chuyển</th>
                  <th className="p-4">Sản Phẩm & Ghi Chú</th>
                  <th className="p-4 text-right">Tổng Đơn / Thu COD</th>
                  <th className="p-4 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {filteredHistory.map((order) => {
                  const codBalance = order.tong_tien_don - (order.tien_coc || 0)
                  return (
                    <tr key={order.ma_don_hang} className={order.trang_thai_don === 'BI_BOM' ? 'bg-red-50/50 text-slate-400' : 'hover:bg-slate-50 transition-colors'}>
                      <td className="p-4">
                        <div className="font-bold text-[#0B132B] text-xs">{order.ma_don_hang}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{new Date(order.ngay_ban).toLocaleDateString('vi-VN')}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">NV: {order.ten_nhan_vien || 'N/A'}</div>
                      </td>
                      <td className="p-4">
                        <div className="font-bold text-[#0B132B]">{order.customers?.ho_ten}</div>
                        <div className="text-[11px] text-slate-500">{order.customers?.so_dien_thoai}</div>
                        <span className="inline-block mt-1.5 bg-blue-50 text-[#2563EB] text-[10px] font-bold px-2 py-0.5 rounded border border-blue-200">
                          {order.van_chuyen}
                        </span>
                      </td>
                      <td className="p-4 text-xs space-y-1.5">
                        {order.items.map((i: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 text-[#0B132B]">
                            {i.inventory?.hinh_anh ? (
                              <img
                                src={i.inventory.hinh_anh}
                                alt={i.inventory?.ten_ao || 'SKU'}
                                loading="lazy"
                                onClick={() => setPreviewImage({ url: i.inventory.hinh_anh, title: `${i.inventory?.ten_ao} — Size ${i.inventory?.size || 'N/A'}` })}
                                className="w-9 h-9 object-cover rounded-lg border border-[#CBD5E1] shrink-0 cursor-pointer hover:scale-105 transition-transform"
                                title="Bấm để phóng to ảnh"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-slate-100 border border-[#CBD5E1] flex items-center justify-center text-slate-400 shrink-0">
                                <ImageIcon size={14} />
                              </div>
                            )}
                            <div>
                              <b>{i.inventory?.ten_ao}</b> <span className="text-[#2563EB] font-bold">(Size {i.inventory?.size})</span> x{i.so_luong_ban} ({Number(i.gia_ban).toLocaleString('vi-VN')}đ)
                            </div>
                          </div>
                        ))}
                        {order.khuyen_mai > 0 && <span className="text-red-500 font-bold block">Giảm giá: -{order.khuyen_mai}%</span>}
                        {order.phi_dieu_chinh !== 0 && (
                          <span className="text-[#2563EB] font-medium block">
                            Phụ thu: {order.phi_dieu_chinh > 0 ? '+' : ''}{Number(order.phi_dieu_chinh).toLocaleString('vi-VN')}đ ({order.ly_do_dieu_chinh})
                          </span>
                        )}
                        {order.ghi_chu_coc_dan_do && (
                          <div className="mt-1 p-2 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 font-medium">
                            📝 {order.ghi_chu_coc_dan_do}
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="font-black text-[#0B132B] text-sm">{Number(order.tong_tien_don).toLocaleString('vi-VN')} đ</div>
                        {order.tien_coc > 0 && (
                          <div className="text-[11px] mt-1 space-y-0.5">
                            <span className="text-slate-500">Cọc: {Number(order.tien_coc).toLocaleString('vi-VN')}đ</span>
                            <div className="font-black text-red-600">Thu COD: {codBalance.toLocaleString('vi-VN')}đ</div>
                          </div>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handlePrint(order)} title="In hóa đơn" className="p-2 bg-[#F4F6F9] hover:bg-slate-200 text-[#0B132B] rounded-lg transition-colors border border-[#CBD5E1]">
                            <Printer size={16} />
                          </button>
                          <button onClick={() => handleEmail(order)} title="Gửi Email Hóa Đơn" className="p-2 bg-blue-50 hover:bg-blue-100 text-[#2563EB] rounded-lg transition-colors border border-blue-200">
                            <Mail size={16} />
                          </button>
                          <button onClick={() => handleOpenEdit(order)} title="Sửa thông tin hóa đơn (Admin)" className="p-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg transition-colors border border-indigo-200">
                            <Edit3 size={16} />
                          </button>
                          {order.trang_thai_don === 'THANH_CONG' ? (
                            <button onClick={() => handleReturnOrder(order)} title="Khách bom đơn" className="p-2 bg-red-50 hover:bg-red-100 text-red-500 rounded-lg transition-colors border border-red-200">
                              <RotateCcw size={16} />
                            </button>
                          ) : (
                            <span className="text-[10px] font-black bg-red-100 text-red-700 px-2 py-1 rounded-md border border-red-200">BOM</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filteredHistory.length === 0 && (
                  <tr><td colSpan={5} className="p-12 text-center text-slate-400 font-medium">Không tìm thấy dữ liệu hóa đơn nào.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* MODAL SỬA GIAO DỊCH */}
      {editingOrder && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#FFFFFF] rounded-2xl shadow-2xl max-w-xl w-full p-8 space-y-5 max-h-[90vh] overflow-y-auto border border-[#CBD5E1]">
            <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-4">
              <div>
                <h3 className="text-lg font-black text-[#0B132B] font-sans">Sửa Hóa Đơn: {editingOrder.ma_don_hang}</h3>
                <span className="text-xs text-slate-500 font-medium">Khách hàng: <b>{editingOrder.customers?.ho_ten}</b></span>
              </div>
              <button onClick={() => setEditingOrder(null)} className="p-2 hover:bg-[#F4F6F9] rounded-full text-slate-400 hover:text-[#0B132B] transition-colors">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEditOrder} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Thu ngân</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none"
                    value={editFormData.ten_nhan_vien}
                    onChange={e => setEditFormData({ ...editFormData, ten_nhan_vien: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Phương thức vận chuyển</label>
                  <input
                    type="text"
                    required
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none"
                    value={editFormData.van_chuyen}
                    onChange={e => setEditFormData({ ...editFormData, van_chuyen: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Chiết khấu (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-black text-red-600 focus:bg-white focus:outline-none"
                    value={editFormData.khuyen_mai}
                    onChange={e => setEditFormData({ ...editFormData, khuyen_mai: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Lý do giảm giá</label>
                  <input
                    type="text"
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none"
                    value={editFormData.ghi_chu_giam_gia}
                    onChange={e => setEditFormData({ ...editFormData, ghi_chu_giam_gia: e.target.value })}
                  />
                </div>
              </div>

              {/* KHUNG HIỆU CHỈNH GIÁ TRONG MODAL: nền #F8FAFC viền #93C5FD */}
              <div className="grid grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-[#93C5FD]">
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Phụ phí / Hiệu chỉnh (VNĐ)</label>
                  <input
                    type="number"
                    step="1000"
                    className="w-full bg-white border border-[#93C5FD] rounded-xl p-3 text-xs font-black text-[#0B132B] focus:outline-none"
                    value={editFormData.phi_dieu_chinh}
                    onChange={e => setEditFormData({ ...editFormData, phi_dieu_chinh: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Lý do hiệu chỉnh</label>
                  <input
                    type="text"
                    className="w-full bg-white border border-[#93C5FD] rounded-xl p-3 text-xs font-medium focus:outline-none"
                    value={editFormData.ly_do_dieu_chinh}
                    onChange={e => setEditFormData({ ...editFormData, ly_do_dieu_chinh: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Tiền cọc (VNĐ)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-black text-[#0B132B] focus:bg-white focus:outline-none"
                    value={editFormData.tien_coc}
                    onChange={e => setEditFormData({ ...editFormData, tien_coc: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B132B] mb-1.5">Dặn dò / Ghi chú ship</label>
                  <textarea
                    rows={2}
                    className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none"
                    value={editFormData.ghi_chu_coc_dan_do}
                    onChange={e => setEditFormData({ ...editFormData, ghi_chu_coc_dan_do: e.target.value })}
                  />
                </div>
              </div>

              <div className="border-t border-[#CBD5E1] pt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-5 py-2.5 bg-[#F4F6F9] hover:bg-slate-200 text-[#0B132B] rounded-xl text-xs font-bold transition-all border border-[#CBD5E1]"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#1E3A8A] hover:bg-[#1d4ed8] text-white rounded-xl text-xs font-bold shadow-lg transition-all uppercase"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}
