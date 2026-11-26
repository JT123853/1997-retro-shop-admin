'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../../lib/supabase'
import { Users, PlusCircle, Trash2, Edit, Search, Mail, Phone, UserCheck, Sparkles } from 'lucide-react'

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  
  const [formData, setFormData] = useState({ ho_ten: '', so_dien_thoai: '', email: '' })

  useEffect(() => { fetchCustomers() }, [])

  const fetchCustomers = async () => {
    const { data } = await supabase.from('customers').select('*').order('created_at', { ascending: false })
    if (data) setCustomers(data)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isEditing && editId) {
      await supabase.from('customers').update(formData).eq('id', editId)
      alert('Cập nhật khách hàng thành công!')
      setIsEditing(false); setEditId(null)
    } else {
      await supabase.from('customers').insert([formData])
      alert('Thêm khách hàng thành công!')
    }
    setFormData({ ho_ten: '', so_dien_thoai: '', email: '' })
    fetchCustomers()
  }

  const handleDelete = async (id: string) => {
    if(!confirm('Bạn có chắc chắn muốn xóa khách hàng này?')) return
    await supabase.from('customers').delete().eq('id', id)
    fetchCustomers()
  }

  const filteredCustomers = customers.filter(c => 
    c.ho_ten.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.so_dien_thoai.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 bg-[#F4F6F9] text-[#0B132B] min-h-screen">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#1E3A8A] text-white rounded-2xl shadow-lg shadow-[#1E3A8A]/25 flex items-center justify-center">
            <Users size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#0B132B] tracking-tight font-sans">Quản Lý Khách Hàng (CRM)</h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Quản lý cơ sở dữ liệu khách hàng thân thiết, số điện thoại & email gửi hóa đơn</p>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
          <input 
            type="text"
            placeholder="Tìm tên, SĐT, email khách hàng..."
            className="w-full pl-10 pr-3 py-2.5 bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#1E3A8A] shadow-sm font-medium transition-all"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Form thêm/sửa khách hàng */}
        <div className="lg:col-span-4 bg-[#FFFFFF] p-6 rounded-2xl border border-[#CBD5E1] shadow-sm space-y-5 h-fit">
          <div className="border-b border-[#CBD5E1] pb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B132B] flex items-center gap-2 font-sans">
              <Sparkles size={16} className="text-[#2563EB]" />
              {isEditing ? 'Sửa thông tin khách hàng' : 'Thêm khách hàng mới'}
            </h2>
            {isEditing && (
              <span className="text-[10px] font-bold bg-blue-50 text-[#2563EB] px-2 py-0.5 rounded border border-blue-200">Đang sửa</span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Họ và tên khách</label>
              <input 
                required 
                type="text" 
                placeholder="VD: Nguyễn Văn A"
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" 
                value={formData.ho_ten} 
                onChange={e => setFormData({...formData, ho_ten: e.target.value})} 
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0B132B] mb-1.5">Số điện thoại</label>
              <input 
                required 
                type="text" 
                placeholder="VD: 0987654321"
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" 
                value={formData.so_dien_thoai} 
                onChange={e => setFormData({...formData, so_dien_thoai: e.target.value})} 
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#1E3A8A] mb-1.5">Email (Để gửi hóa đơn)</label>
              <input 
                type="email" 
                placeholder="VD: khachhang@gmail.com" 
                className="w-full bg-[#F4F6F9] border border-[#CBD5E1] rounded-xl p-3 text-xs font-medium focus:bg-white focus:outline-none focus:border-[#1E3A8A] transition-all" 
                value={formData.email} 
                onChange={e => setFormData({...formData, email: e.target.value})} 
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button 
                type="submit" 
                className="flex-1 bg-[#1E3A8A] hover:bg-[#1d4ed8] active:scale-[0.99] text-white py-3.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-[#1E3A8A]/25 transition-all"
              >
                {isEditing ? <Edit size={16}/> : <PlusCircle size={16}/>} {isEditing ? 'LƯU THAY ĐỔI' : 'THÊM KHÁCH HÀNG'}
              </button>
              {isEditing && (
                <button 
                  type="button" 
                  onClick={() => {setIsEditing(false); setEditId(null); setFormData({ ho_ten: '', so_dien_thoai: '', email: '' })}} 
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-3.5 rounded-xl font-bold text-xs transition-all"
                >
                  HỦY
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Danh sách khách hàng */}
        <div className="lg:col-span-8 bg-[#FFFFFF] rounded-2xl border border-[#CBD5E1] shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 bg-[#F4F6F9] border-b border-[#CBD5E1] flex items-center justify-between">
            <span className="font-bold text-[#0B132B] text-xs uppercase tracking-wider flex items-center gap-2 font-sans">
              <UserCheck size={16} className="text-[#1E3A8A]" /> Danh Sách Khách Hàng ({filteredCustomers.length})
            </span>
          </div>

          <div className="overflow-x-auto flex-1 max-h-[600px]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F6F9] border-b border-[#CBD5E1] text-[#0B132B] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-4">Họ và Tên</th>
                  <th className="p-4">Số Điện Thoại</th>
                  <th className="p-4">Email</th>
                  <th className="p-4 text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F4F6F9] transition-colors">
                    <td className="p-4 font-bold text-[#0B132B] text-sm">{c.ho_ten}</td>
                    <td className="p-4 font-medium text-slate-700 flex items-center gap-1.5">
                      <Phone size={14} className="text-slate-400" /> {c.so_dien_thoai}
                    </td>
                    <td className="p-4 text-[#2563EB] font-medium">
                      {c.email ? (
                        <span className="flex items-center gap-1.5"><Mail size={14} className="text-blue-400" /> {c.email}</span>
                      ) : (
                        <span className="text-slate-400 italic">Chưa cập nhật email</span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex items-center justify-center gap-2.5">
                        <button 
                          onClick={() => { setIsEditing(true); setEditId(c.id); setFormData({ ho_ten: c.ho_ten, so_dien_thoai: c.so_dien_thoai, email: c.email || '' }) }} 
                          className="p-2 bg-blue-50 text-[#2563EB] hover:bg-blue-100 rounded-lg transition-colors"
                          title="Chỉnh sửa"
                        >
                          <Edit size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(c.id)} 
                          className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                          title="Xóa"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredCustomers.length === 0 && (
                  <tr><td colSpan={4} className="p-12 text-center text-slate-400 font-medium">Không tìm thấy khách hàng nào.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  )
}
