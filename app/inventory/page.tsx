'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Package, PlusCircle, Trash2, Edit, X, Image as ImageIcon, UploadCloud, Search, History, Calendar, Sparkles } from 'lucide-react'

export default function InventoryPage() {
  const [inventory, setInventory] = useState<any[]>([])
  const [receipts, setReceipts] = useState<any[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  
  const [inventorySearch, setInventorySearch] = useState('')
  const [receiptSearch, setReceiptSearch] = useState('')
  const [activeTab, setActiveTab] = useState<'stock' | 'history'>('stock')

  const [formData, setFormData] = useState({
    ten_ao: '', size: 'M', so_luong: 0, gia_nhap: 0, gia_ban: 0, hinh_anh: '', ghi_chu_nhap: ''
  })

  useEffect(() => { 
    fetchInventory()
    fetchReceipts()
  }, [])

  const fetchInventory = async () => {
    const { data } = await supabase.from('inventory').select('*').order('created_at', { ascending: false })
    if (data) setInventory(data)
  }

  const fetchReceipts = async () => {
    const { data } = await supabase.from('inventory_receipts').select('*').order('created_at', { ascending: false }).limit(200)
    if (data) setReceipts(data)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    const file = e.target.files[0]
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setUploading(true)

    let finalImageUrl = formData.hinh_anh

    if (selectedFile) {
      const fileExt = selectedFile.name.split('.').pop()
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage.from('product_images').upload(fileName, selectedFile)
      if (uploadError) {
        alert('Lỗi tải ảnh: ' + uploadError.message)
        setUploading(false)
        return
      }
      const { data: publicUrlData } = supabase.storage.from('product_images').getPublicUrl(fileName)
      finalImageUrl = publicUrlData.publicUrl
    }

    if (isEditing && editId) {
      const oldItem = inventory.find(i => i.id === editId)
      const oldQty = Number(oldItem?.so_luong || 0)
      const newQty = Number(formData.so_luong)
      const diff = newQty - oldQty

      const { error: updateError } = await supabase.from('inventory').update({
        ten_ao: formData.ten_ao,
        size: formData.size,
        so_luong: newQty,
        gia_nhap: Number(formData.gia_nhap),
        gia_ban: Number(formData.gia_ban),
        hinh_anh: finalImageUrl
      }).eq('id', editId)

      if (updateError) {
        alert('Lỗi cập nhật sản phẩm: ' + updateError.message)
        setUploading(false)
        return
      }

      // Kiểm tra các thay đổi thông tin để ghi log đầy đủ (nhập thêm / giảm kho / sửa thông tin)
      const changes: string[] = []
      if (oldItem) {
        if (oldItem.ten_ao !== formData.ten_ao) changes.push(`Tên: "${oldItem.ten_ao}" → "${formData.ten_ao}"`)
        if (oldItem.size !== formData.size) changes.push(`Size: ${oldItem.size} → ${formData.size}`)
        if (Number(oldItem.gia_nhap) !== Number(formData.gia_nhap)) {
          changes.push(`Giá nhập: ${Number(oldItem.gia_nhap).toLocaleString('vi-VN')}đ → ${Number(formData.gia_nhap).toLocaleString('vi-VN')}đ`)
        }
        if (Number(oldItem.gia_ban) !== Number(formData.gia_ban)) {
          changes.push(`Giá bán: ${Number(oldItem.gia_ban).toLocaleString('vi-VN')}đ → ${Number(formData.gia_ban).toLocaleString('vi-VN')}đ`)
        }
      }

      const customNote = formData.ghi_chu_nhap.trim()
      let receiptNote = ''
      let shouldLogReceipt = false

      if (diff > 0) {
        shouldLogReceipt = true
        receiptNote = `[Nhập thêm] ${customNote || 'Cập nhật bổ sung / Bù hàng NCC'}${changes.length ? ` (${changes.join('; ')})` : ''}`
      } else if (diff < 0) {
        shouldLogReceipt = true
        receiptNote = `[Giảm/Xóa kho] ${customNote || `Điều chỉnh giảm tồn từ ${oldQty} → ${newQty} áo`}${changes.length ? ` (${changes.join('; ')})` : ''}`
      } else if (changes.length > 0 || customNote) {
        shouldLogReceipt = true
        receiptNote = `[Sửa thông tin] ${[...changes, customNote].filter(Boolean).join(' • ')}`
      }

      if (shouldLogReceipt) {
        const { error: recError } = await supabase.from('inventory_receipts').insert([{
          inventory_id: editId,
          ten_ao: formData.ten_ao,
          size: formData.size,
          so_luong_nhap: diff,
          gia_nhap: Number(formData.gia_nhap),
          ghi_chu: receiptNote
        }])
        if (recError) {
          alert('Đã cập nhật kho nhưng không thể ghi lịch sử biến động: ' + recError.message)
        }
      }

      alert('Cập nhật thành công!')
      setIsEditing(false)
      setEditId(null)
    } else {
      const { data: newInv, error } = await supabase.from('inventory').insert([{
        ten_ao: formData.ten_ao,
        size: formData.size,
        so_luong: Number(formData.so_luong),
        gia_nhap: Number(formData.gia_nhap),
        gia_ban: Number(formData.gia_ban),
        hinh_anh: finalImageUrl
      }]).select().single()

      if (error) {
        alert('Lỗi nhập sản phẩm mới: ' + error.message)
        setUploading(false)
        return
      }

      if (newInv) {
        const { error: recError } = await supabase.from('inventory_receipts').insert([{
          inventory_id: newInv.id,
          ten_ao: formData.ten_ao,
          size: formData.size,
          so_luong_nhap: Number(formData.so_luong),
          gia_nhap: Number(formData.gia_nhap),
          ghi_chu: formData.ghi_chu_nhap.trim() || 'Lô hàng mới nhập'
        }])
        if (recError) {
          alert('Đã thêm sản phẩm nhưng không thể ghi lịch sử nhập: ' + recError.message)
        } else {
          alert('Nhập sản phẩm mới thành công!')
        }
      }
    }

    setFormData({ ten_ao: '', size: 'M', so_luong: 0, gia_nhap: 0, gia_ban: 0, hinh_anh: '', ghi_chu_nhap: '' })
    setSelectedFile(null)
    setPreviewUrl('')
    setUploading(false)
    fetchInventory()
    fetchReceipts()
  }

  const handleEditClick = (item: any) => {
    setIsEditing(true)
    setEditId(item.id)
    setFormData({
      ten_ao: item.ten_ao, size: item.size, so_luong: item.so_luong, 
      gia_nhap: item.gia_nhap, gia_ban: item.gia_ban, hinh_anh: item.hinh_anh || '', ghi_chu_nhap: ''
    })
    setPreviewUrl(item.hinh_anh || '')
    setSelectedFile(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDeleteItem = async (item: any) => {
    const reason = prompt(`Xác nhận xóa "${item.ten_ao} (Size ${item.size})" khỏi kho?\nNhập lý do xóa (tùy chọn):`, 'Xóa sản phẩm khỏi danh mục kho')
    if (reason === null) return

    const qtyBeforeDelete = Number(item.so_luong) || 0
    await supabase.from('inventory_receipts').insert([{
      inventory_id: item.id,
      ten_ao: item.ten_ao,
      size: item.size,
      so_luong_nhap: -qtyBeforeDelete,
      gia_nhap: Number(item.gia_nhap) || 0,
      ghi_chu: `[Xóa SKU] ${reason.trim() || 'Xóa sản phẩm khỏi kho'} (tồn trước xóa: ${qtyBeforeDelete} áo)`
    }])

    const { error } = await supabase.from('inventory').delete().eq('id', item.id)
    if (error) {
      alert('Không thể xóa sản phẩm (có thể sản phẩm đã phát sinh đơn hàng): ' + error.message)
      return
    }
    fetchInventory()
    fetchReceipts()
  }

  const editingOldItem = isEditing && editId ? inventory.find(i => i.id === editId) : null
  const editingQtyDiff = editingOldItem ? Number(formData.so_luong) - Number(editingOldItem.so_luong || 0) : 0

  const filteredInventory = inventory.filter(i => 
    i.ten_ao.toLowerCase().includes(inventorySearch.toLowerCase()) || 
    i.size.toLowerCase().includes(inventorySearch.toLowerCase())
  )

  const filteredReceipts = receipts.filter(r => 
    r.ten_ao.toLowerCase().includes(receiptSearch.toLowerCase()) || 
    r.size.toLowerCase().includes(receiptSearch.toLowerCase()) ||
    (r.ghi_chu && r.ghi_chu.toLowerCase().includes(receiptSearch.toLowerCase()))
  )

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 relative bg-[#F4F6F9] text-[#0B132B] min-h-screen">
      {enlargedImage && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-4 backdrop-blur-md animate-fade-in" onClick={() => setEnlargedImage(null)}>
          <div className="relative max-w-3xl w-full flex justify-center">
            <button className="absolute -top-12 right-0 text-white hover:text-blue-400 transition-colors" onClick={() => setEnlargedImage(null)}>
              <X size={32} />
            </button>
            <img src={enlargedImage} alt="Phóng to" className="max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-slate-700" />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#1E3A8A] text-white rounded-2xl shadow-lg shadow-[#1E3A8A]/25 flex items-center justify-center">
            <Package size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0B132B] tracking-tight font-sans">Quản Lý Tồn Kho & Lịch Sử Nhập Hàng</h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Kiểm soát danh mục áo retro, giá vốn, giá bán lẻ và nhật ký nhập hàng</p>
          </div>
        </div>

        <div className="flex bg-[#F4F6F9] p-1.5 rounded-xl border border-[#CBD5E1] shadow-inner">
          <button 
            onClick={() => setActiveTab('stock')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'stock' ? 'bg-[#FFFFFF] shadow-md text-[#1E3A8A]' : 'text-slate-600 hover:text-[#0B132B]'}`}
          >
            Danh sách kho ({filteredInventory.length})
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-[#FFFFFF] shadow-md text-[#2563EB]' : 'text-slate-600 hover:text-[#0B132B]'}`}
          >
            <History size={15} /> Lịch sử nhập hàng ({filteredReceipts.length})
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* FORM NHẬP / SỬA HÀNG */}
        <div className="lg:col-span-4 bg-[#FFFFFF] p-6 rounded-2xl shadow-sm border border-[#CBD5E1] h-fit space-y-5">
          <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-3">
            <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2 font-sans">
              <Sparkles size={16} className="text-[#2563EB]" />
              {isEditing ? 'Sửa thông tin / Bù hàng' : 'Nhập lô hàng mới'}
            </h2>
            {isEditing && (
              <span className="text-[10px] font-bold bg-blue-50 text-[#2563EB] px-2 py-0.5 rounded border border-blue-200">Đang chỉnh sửa</span>
            )}
          </div>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-4 border-2 border-dashed border-[#CBD5E1] bg-[#F4F6F9] rounded-2xl text-center transition-all hover:bg-white">
              <label className="block text-xs font-bold mb-2 text-[#0B132B] uppercase tracking-wider">Hình ảnh sản phẩm</label>
              {previewUrl ? (
                <div className="relative inline-block mb-3">
                  <img src={previewUrl} alt="Preview" className="h-32 object-cover rounded-xl border border-[#CBD5E1] shadow-md" />
                  <button type="button" onClick={() => { setSelectedFile(null); setPreviewUrl(''); setFormData({...formData, hinh_anh: ''}) }} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-1 shadow-md hover:bg-red-700 transition-colors">
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="flex justify-center mb-3 text-slate-400"><UploadCloud size={38} /></div>
              )}
              <input type="file" id="fileUpload" accept="image/*" onChange={handleFileChange} className="hidden" />
              <label htmlFor="fileUpload" className="cursor-pointer bg-white border border-[#CBD5E1] text-[#1E3A8A] hover:bg-slate-50 px-4 py-2 rounded-xl font-bold text-xs inline-block shadow-sm transition-all">
                {previewUrl ? 'Đổi ảnh khác' : 'Chọn ảnh từ máy...'}
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Tên áo / Đội bóng</label>
              <input required type="text" className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" value={formData.ten_ao} onChange={e => setFormData({...formData, ten_ao: e.target.value})} placeholder="VD: Barcelona away 97/98 ( Player )" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Size áo</label>
                <select className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-bold focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all cursor-pointer" value={formData.size} onChange={e => setFormData({...formData, size: e.target.value})}>
                  <option>S</option><option>M</option><option>L</option><option>XL</option><option>XXL</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Số lượng {isEditing ? 'mới' : 'nhập'}</label>
                <input required type="number" min="0" className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-bold focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" value={formData.so_luong} onChange={e => setFormData({...formData, so_luong: Number(e.target.value)})} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-red-600 mb-1.5">Giá Vốn Nhập</label>
                <input required type="number" min="0" className="w-full bg-red-50/40 border border-red-200 rounded-xl p-3 text-xs font-bold text-red-600 focus:bg-white focus:outline-none focus:border-red-500 transition-all" value={formData.gia_nhap} onChange={e => setFormData({...formData, gia_nhap: Number(e.target.value)})} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1.5">Giá Bán Lẻ</label>
                <input required type="number" min="0" className="w-full bg-blue-50/40 border border-blue-200 rounded-xl p-3 text-xs font-extrabold text-[#1E3A8A] focus:bg-white focus:outline-none focus:border-[#2563EB] transition-all" value={formData.gia_ban} onChange={e => setFormData({...formData, gia_ban: Number(e.target.value)})} />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                {isEditing ? 'Lý do thay đổi (Nhập thêm / Giảm kho / Sửa thông tin)' : 'Ghi chú đợt nhập (Nhà cung cấp / Lô hàng)'}
              </label>
              {isEditing && editingOldItem && (
                <div className={`mb-2 px-3 py-2 rounded-xl text-[11px] font-bold border flex items-center justify-between ${
                  editingQtyDiff > 0
                    ? 'bg-blue-50 text-[#1E3A8A] border-blue-200'
                    : editingQtyDiff < 0
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}>
                  <span>Tồn kho: {editingOldItem.so_luong} → {formData.so_luong} áo</span>
                  <span>
                    {editingQtyDiff > 0 ? `+${editingQtyDiff} nhập thêm` : editingQtyDiff < 0 ? `${editingQtyDiff} giảm/xóa kho` : 'Không đổi SL'}
                  </span>
                </div>
              )}
              <input type="text" className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-2.5 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" placeholder={isEditing ? 'VD: Áo lỗi bỏ kho, bù hàng NCC, cập nhật giá...' : 'VD: Lô hàng mới nhập đợt 1...'} value={formData.ghi_chu_nhap} onChange={e => setFormData({...formData, ghi_chu_nhap: e.target.value})} />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={uploading} className={`flex-1 text-white py-3.5 px-4 rounded-xl font-bold text-xs flex justify-center items-center gap-2 shadow-lg transition-all ${uploading ? 'bg-slate-400' : 'bg-[#1E3A8A] hover:bg-[#1d4ed8] shadow-[#1E3A8A]/25 active:scale-[0.99]'}`}>
                {uploading ? 'Đang lưu...' : (isEditing ? <><Edit size={16} /> LƯU THAY ĐỔI</> : <><PlusCircle size={16} /> NHẬP HÀNG VÀO KHO</>)}
              </button>
              {isEditing && (
                <button type="button" onClick={() => { setIsEditing(false); setFormData({ ten_ao: '', size: 'M', so_luong: 0, gia_nhap: 0, gia_ban: 0, hinh_anh: '', ghi_chu_nhap: '' }); setSelectedFile(null); setPreviewUrl('') }} className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-3.5 rounded-xl font-bold text-xs transition-all">HỦY</button>
              )}
            </div>
          </form>
        </div>

        {/* TAB 1 & 2: DANH SÁCH HOẶC LỊCH SỬ */}
        <div className="lg:col-span-8 bg-[#FFFFFF] rounded-2xl shadow-sm border border-[#CBD5E1] overflow-hidden flex flex-col">
          {activeTab === 'stock' ? (
            <>
              <div className="p-4 bg-[#F4F6F9] border-b border-[#CBD5E1] flex items-center justify-between gap-4">
                <span className="font-bold text-[#0B132B] text-xs uppercase tracking-wider font-sans">Tồn kho hiện tại ({filteredInventory.length} sản phẩm)</span>
                <div className="relative w-72">
                  <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Tìm theo tên áo hoặc size..." 
                    className="w-full pl-10 pr-3 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1E3A8A] shadow-sm font-medium transition-all"
                    value={inventorySearch}
                    onChange={e => setInventorySearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-4">Ảnh</th>
                      <th className="p-4">Sản phẩm</th>
                      <th className="p-4 text-center">Tồn kho</th>
                      <th className="p-4 text-right">Giá bán</th>
                      <th className="p-4 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInventory.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F4F6F9] transition-colors">
                        <td className="p-4">
                          {item.hinh_anh ? (
                            <img src={item.hinh_anh} alt="áo" className="w-12 h-12 object-cover rounded-xl cursor-pointer border border-[#CBD5E1] shadow-sm hover:scale-105 transition-transform" onClick={() => setEnlargedImage(item.hinh_anh)} />
                          ) : (
                            <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 border border-[#CBD5E1]"><ImageIcon size={18} /></div>
                          )}
                        </td>
                        <td className="p-4 font-medium text-[#0B132B]">
                          <div className="font-bold text-[#0B132B]">{item.ten_ao}</div>
                          <span className="inline-block mt-1 text-[10px] text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">Size: {item.size}</span>
                        </td>
                        <td className="p-4 text-center font-black text-sm text-[#0B132B]">{item.so_luong}</td>
                        <td className="p-4 text-right font-extrabold text-[#1E3A8A] text-sm">{Number(item.gia_ban).toLocaleString('vi-VN')} đ</td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-3">
                            <button onClick={() => handleEditClick(item)} className="p-2 bg-blue-50 text-[#2563EB] hover:bg-blue-100 rounded-lg transition-colors" title="Chỉnh sửa"><Edit size={16} /></button>
                            <button onClick={() => handleDeleteItem(item)} className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors" title="Xóa"><Trash2 size={16} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredInventory.length === 0 && (
                      <tr><td colSpan={5} className="p-12 text-center text-slate-400 font-medium">Không tìm thấy sản phẩm nào trong kho.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 bg-[#F4F6F9] border-b border-[#CBD5E1] flex items-center justify-between gap-4">
                <span className="font-bold text-[#0B132B] text-xs uppercase tracking-wider flex items-center gap-2 font-sans">
                  <History size={16} className="text-[#2563EB]" /> Nhật ký các lần nhập hàng ({filteredReceipts.length} bản ghi)
                </span>
                <div className="relative w-72">
                  <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Tìm lịch sử nhập, ghi chú..." 
                    className="w-full pl-10 pr-3 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#2563EB] shadow-sm font-medium transition-all"
                    value={receiptSearch}
                    onChange={e => setReceiptSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-4">Thời gian</th>
                      <th className="p-4">Sản phẩm & Size</th>
                      <th className="p-4 text-center">Biến động SL</th>
                      <th className="p-4 text-right">Giá vốn</th>
                      <th className="p-4">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReceipts.map((rec) => {
                      const qty = Number(rec.so_luong_nhap) || 0
                      return (
                        <tr key={rec.id} className="hover:bg-[#F4F6F9] transition-colors">
                          <td className="p-4 text-slate-500 font-medium whitespace-nowrap">
                            {new Date(rec.created_at).toLocaleDateString('vi-VN')} {new Date(rec.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="p-4 font-medium text-[#0B132B]">
                            <div className="font-bold">{rec.ten_ao}</div>
                            <span className="inline-block mt-1 text-[10px] text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">Size: {rec.size}</span>
                          </td>
                          <td className="p-4 text-center">
                            {qty > 0 ? (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-[#1E3A8A] border border-blue-200 font-black text-xs">
                                +{qty}
                              </span>
                            ) : qty < 0 ? (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-red-50 text-red-600 border border-red-200 font-black text-xs">
                                {qty}
                              </span>
                            ) : (
                              <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-bold text-[11px]">
                                Sửa
                              </span>
                            )}
                          </td>
                          <td className="p-4 text-right font-semibold text-slate-700 whitespace-nowrap">{Number(rec.gia_nhap).toLocaleString('vi-VN')} đ</td>
                          <td className="p-4 text-slate-500 italic">{rec.ghi_chu || 'Nhập kho'}</td>
                        </tr>
                      )
                    })}
                    {filteredReceipts.length === 0 && (
                      <tr><td colSpan={5} className="p-12 text-center text-slate-400 font-medium">Không có bản ghi nhập hàng nào.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  )
}
