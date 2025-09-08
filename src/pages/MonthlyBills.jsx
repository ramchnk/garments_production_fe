import React, { useEffect, useMemo, useState } from 'react'
import {
  Card,
  Table,
  Button,
  Form,
  Input,
  InputNumber,
  Space,
  message,
  Typography,
  Row,
  Col,
  Modal,
  DatePicker,
  Checkbox,
  Upload,
  Divider,
  Popconfirm,
  Tag,
  Select,
  AutoComplete,
} from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UploadOutlined,
  DownloadOutlined,
} from '@ant-design/icons'
import axios from 'axios'
import JSZip from 'jszip'
import { saveAs } from 'file-saver'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { TextArea } = Input
const { Option } = Select

const API_BASE_URL = (import.meta?.env?.VITE_API_ROOT || '')
axios.defaults.baseURL = API_BASE_URL

const GST_RATE = 0.05 // 5%

// Helpers
const asMoney = (n) => (n || n === 0 ? `₹${Number(n).toFixed(2)}` : '-')

// Compute Purchase Lot: fabric_count-color-DD/MM based on bill date
const computePurchaseLot = (item, billDate) => {
  try {
    const count = (item?.fabric_count || '').toString().trim()
    const color = (item?.fabric_color || '').toString().trim()
    const datePart = dayjs(billDate).isValid() ? dayjs(billDate).format('DD/MM') : dayjs().format('DD/MM')
    if (!count && !color) return ''
    return `${count}-${color}-${datePart}`
  } catch {
    return ''
  }
}

// Maintain Purchase Lot Index (available KG per lot) in localStorage
const PURCHASE_LOT_KEY = 'purchaseLotsIndex'

const updatePurchaseLotsFromBills = (bills = []) => {
  // Merge strategy: keep existing remaining (total_kg), update original_kg from bills, add new lots
  const existing = getPurchaseLotIndex()
  const aggregated = {}
  ;(bills || []).forEach((bill) => {
    const billDate = bill?.bill_date
    ;(bill?.fabric_items || []).forEach((it) => {
      const lot = computePurchaseLot(it, billDate)
      if (!lot) return
      const kg = Number(it?.kg) || 0
      aggregated[lot] = (aggregated[lot] || 0) + kg
    })
  })

  const merged = { ...existing }
  Object.entries(aggregated).forEach(([lot, original]) => {
    if (merged[lot]) {
      // Preserve remaining (total_kg); update original_kg
      const prev = merged[lot]
      const orig = Number(original) || 0
      const remaining = Math.min(orig, Number(prev.total_kg) || 0)
      merged[lot] = { lot, total_kg: remaining, original_kg: orig }
    } else {
      // New lot: set both original_kg and available (total_kg)
      const orig = Number(original) || 0
      merged[lot] = { lot, total_kg: orig, original_kg: orig }
    }
  })

  localStorage.setItem(PURCHASE_LOT_KEY, JSON.stringify(merged))
}

const getPurchaseLotIndex = () => {
  try {
    const raw = localStorage.getItem(PURCHASE_LOT_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export default function MonthlyBills() {
  const [form] = Form.useForm()
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingBill, setEditingBill] = useState(null)
  const [bills, setBills] = useState([])
  const [accBills, setAccBills] = useState([])
  const [loading, setLoading] = useState(false)
  const [supplierSuggestions, setSupplierSuggestions] = useState([])
  const [billType, setBillType] = useState('fabric') // future: accessories, jobwork
  const [colorOptions, setColorOptions] = useState([])
  const [fabricTypeOptions, setFabricTypeOptions] = useState([])
  const [fabricCountOptions, setFabricCountOptions] = useState([])

  const DEFAULT_FABRIC_TYPES = ['cotton SJ', 'cotton lycra', 'cotton loopknit']
  const DEFAULT_FABRIC_COUNTS = ['30s', '25s', '34s', '40s', '20s']

  // Load suggestions & bills from localStorage
  useEffect(() => {
    try {
      const savedSuppliers = localStorage.getItem('supplierSuggestions')
      if (savedSuppliers) setSupplierSuggestions(JSON.parse(savedSuppliers))
  const savedBills = localStorage.getItem('monthlyBills')
  if (savedBills) {
    const parsed = JSON.parse(savedBills)
    setBills(parsed)
    // keep purchase lot index in sync on load
    try { updatePurchaseLotsFromBills(parsed) } catch {}
  }
  const savedAcc = localStorage.getItem('accessoriesBills')
  if (savedAcc) setAccBills(JSON.parse(savedAcc))
      const savedTypes = localStorage.getItem('fabricTypeOptions')
      const types = savedTypes ? JSON.parse(savedTypes) : DEFAULT_FABRIC_TYPES
      setFabricTypeOptions(types)
      if (!savedTypes) localStorage.setItem('fabricTypeOptions', JSON.stringify(types))

      const savedCounts = localStorage.getItem('fabricCountOptions')
      const counts = savedCounts ? JSON.parse(savedCounts) : DEFAULT_FABRIC_COUNTS
      setFabricCountOptions(counts)
      if (!savedCounts) localStorage.setItem('fabricCountOptions', JSON.stringify(counts))

      // preload fabric colors from local storage and backend (best-effort)
      const savedColors = localStorage.getItem('fabricColorOptions')
      const localColors = savedColors ? JSON.parse(savedColors) : []
      setColorOptions(localColors)
      axios
        .get('/api/v1/master-data/colors/')
        .then((res) => {
          const serverColors = Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.data?.items)
            ? res.data.items
            : []
          const names = serverColors
            .map((c) => (c?.name || c?.color_name || c?.title || '').toString().trim())
            .filter(Boolean)
          const merged = Array.from(new Set([...(localColors || []), ...names]))
          setColorOptions(merged)
          localStorage.setItem('fabricColorOptions', JSON.stringify(merged))
        })
        .catch(() => {
          // ignore errors; rely on local storage/manual entries
        })
    } catch {}
  }, [])

  const supplierOptions = useMemo(() => {
    const fromBills = (bills || []).map((b) => b.supplier_name)
    const fromAcc = (accBills || []).map((b) => b.supplier_name)
    const merged = Array.from(new Set([...(supplierSuggestions || []), ...fromBills, ...fromAcc].filter(Boolean)))
    return merged.map((s) => ({ value: s }))
  }, [bills, accBills, supplierSuggestions])

  const persistBills = (list) => {
    localStorage.setItem('monthlyBills', JSON.stringify(list))
    setBills(list)
  try { updatePurchaseLotsFromBills(list) } catch {}
  }

  const persistAccBills = (list) => {
    localStorage.setItem('accessoriesBills', JSON.stringify(list))
    setAccBills(list)
  }

  const saveSupplierSuggestion = (name) => {
    if (!name) return
    if (supplierSuggestions.includes(name)) return
    const updated = [...supplierSuggestions, name]
    setSupplierSuggestions(updated)
    localStorage.setItem('supplierSuggestions', JSON.stringify(updated))
  }

  // Auto-create supplier in DB (best-effort)
  const createSupplierIfNotExists = async (name) => {
    if (!name) return null
    try {
      const res = await axios.post('/api/v1/master-data/suppliers/', {
        company_name: name,
        contact_person: '',
        phone: '',
        email: '',
        address: '',
        supplier_type: 'Fabric',
      })
      return res?.data?.id ?? null
    } catch {
      return null
    }
  }

  const openAddModal = () => {
    setEditingBill(null)
    setBillType('fabric')
    setIsModalVisible(true)
    form.resetFields()
    form.setFieldsValue({
      bill_no: '',
      supplier_name: '',
      bill_date: dayjs(),
      gst_bill: true,
      description: '',
  bill_copy_path: '',
  bill_copy_url: '',
  bill_copy_name: '',
  bill_copy_data: '',
      fabric_items: [
        { id: Date.now(), fabric_type: '', fabric_count: '', fabric_color: '', kg: null, price: null },
      ],
    })
  }

  const openEditModal = (record) => {
    setEditingBill(record)
    setBillType(record.bill_type || 'fabric')
    setIsModalVisible(true)
    form.resetFields()
    form.setFieldsValue({
      ...record,
      bill_date: dayjs(record.bill_date),
    })
  }

  const handleDelete = (id) => {
    const updated = bills.filter((b) => b.id !== id)
    persistBills(updated)
    message.success('Bill deleted')
  }

  // Calculations from form
  const watch = Form.useWatch
    ? Form.useWatch // antd v5
    : (name) => form.getFieldValue(name)

  const watchedItems = watch ? watch('fabric_items', form) : form.getFieldValue('fabric_items')
  const watchedGst = watch ? watch('gst_bill', form) : form.getFieldValue('gst_bill')

  const calcSubtotal = useMemo(() => {
    const items = watchedItems || []
    return items.reduce((sum, it) => {
      const kg = parseFloat(it?.kg ?? 0) || 0
      const price = parseFloat(it?.price ?? 0) || 0
      return sum + kg * price
    }, 0)
  }, [watchedItems])

  const gstAmount = useMemo(() => (watchedGst ? calcSubtotal * GST_RATE : 0), [calcSubtotal, watchedGst])
  const totalAmount = useMemo(() => calcSubtotal + gstAmount, [calcSubtotal, gstAmount])

  const uploadProps = {
    name: 'file',
    multiple: false,
    showUploadList: false,
    beforeUpload: () => false,
    onChange: (info) => {
      const file = info.file?.originFileObj || info.file
      if (file) {
        // Upload to backend and store clean URL/path
        const fd = new FormData()
        fd.append('file', file)
        axios
          .post('/api/v1/master-data/uploads/bill-copy', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
          .then((res) => {
            const { url, path } = res?.data || {}
            if (url) {
              form.setFieldsValue({
                bill_copy_path: path || file.name,
                bill_copy_url: url,
                bill_copy_name: file.name,
                bill_copy_data: undefined,
              })
              // Try auto-save only if the form is valid; otherwise prompt the user to save later
              form
                .validateFields()
                .then(() => form.submit())
                .catch(() => {
                  message.success('Bill copy uploaded. Complete the form to save.')
                })
            } else {
              message.error('Failed to upload bill copy')
            }
          })
          .catch(() => message.error('Failed to upload bill copy'))
      }
    },
  }

  const onSubmit = async (values) => {
    try {
      setLoading(true)

      // Validation: at least one valid fabric item
      const items = (values.fabric_items || []).filter((i) => (i.kg ?? 0) > 0 && (i.price ?? 0) > 0)
      if (billType === 'fabric' && items.length === 0) {
        message.error('Add at least one fabric item with kg and price')
        return
      }

      const supplierName = values.supplier_name?.trim()
      saveSupplierSuggestion(supplierName)
      createSupplierIfNotExists(supplierName) // best-effort, non-blocking

      // Compute amounts
      const subtotal = items.reduce((sum, it) => sum + Number(it.kg) * Number(it.price), 0)
      const gstAmt = values.gst_bill ? subtotal * GST_RATE : 0
      const total = subtotal + gstAmt

      const bill = {
        id: editingBill ? editingBill.id : Date.now(),
        bill_type: billType,
        bill_no: values.bill_no,
        supplier_name: supplierName,
        bill_date: dayjs(values.bill_date).format('YYYY-MM-DD'),
        gst_bill: !!values.gst_bill,
        gst_rate: GST_RATE,
        subtotal_amount: subtotal,
        gst_amount: gstAmt,
        total_amount: total,
        description: values.description || '',
        bill_copy_path: values.bill_copy_path || '',
        bill_copy_url: values.bill_copy_url || '',
        bill_copy_name: values.bill_copy_name || '',
        fabric_items: items.map((it) => ({
          id: it.id || Math.random(),
          fabric_type: it.fabric_type || '',
          fabric_count: it.fabric_count || '',
          fabric_color: it.fabric_color || '',
          kg: Number(it.kg) || 0,
          price: Number(it.price) || 0,
          amount: (Number(it.kg) || 0) * (Number(it.price) || 0),
          gst_amount: values.gst_bill ? (Number(it.kg) || 0) * (Number(it.price) || 0) * GST_RATE : 0,
        })),
        created_at: editingBill?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }

      let updated
      if (editingBill) {
        updated = bills.map((b) => (b.id === editingBill.id ? bill : b))
        message.success('Bill updated')
      } else {
        updated = [...bills, bill]
        message.success('Bill added')
      }
  persistBills(updated)
  // update option lists with any new entries typed by the user
  const usedTypes = items.map((it) => (it.fabric_type || '').trim()).filter(Boolean)
  const newTypes = Array.from(new Set([...(fabricTypeOptions || []), ...usedTypes]))
  setFabricTypeOptions(newTypes)
  localStorage.setItem('fabricTypeOptions', JSON.stringify(newTypes))

  const usedCounts = items.map((it) => (it.fabric_count || '').trim()).filter(Boolean)
  const newCounts = Array.from(new Set([...(fabricCountOptions || []), ...usedCounts]))
  setFabricCountOptions(newCounts)
  localStorage.setItem('fabricCountOptions', JSON.stringify(newCounts))

  const usedColors = items.map((it) => (it.fabric_color || '').trim()).filter(Boolean)
  const newColors = Array.from(new Set([...(colorOptions || []), ...usedColors]))
  setColorOptions(newColors)
  localStorage.setItem('fabricColorOptions', JSON.stringify(newColors))
      setIsModalVisible(false)
      form.resetFields()
      setEditingBill(null)
    } catch (e) {
      message.error('Failed to save bill')
    } finally {
      setLoading(false)
    }
  }

  const mainColumns = [
    { title: 'Bill No', dataIndex: 'bill_no', key: 'bill_no', width: 130 },
    { title: 'Supplier', dataIndex: 'supplier_name', key: 'supplier_name', width: 200 },
    {
      title: 'Bill Date', dataIndex: 'bill_date', key: 'bill_date', width: 140,
      render: (d) => dayjs(d).format('DD/MM/YYYY'),
    },
    {
      title: 'GST Bill', dataIndex: 'gst_bill', key: 'gst_bill', width: 100,
      render: (v) => <Tag color={v ? 'green' : 'orange'}>{v ? 'Yes' : 'No'}</Tag>,
    },
    {
      title: 'GST Amt', dataIndex: 'gst_amount', key: 'gst_amount', width: 120,
      render: (v) => asMoney(v),
    },
    {
      title: 'Total Amount', dataIndex: 'total_amount', key: 'total_amount', width: 150,
      render: (v) => asMoney(v),
    },
    {
      title: 'Bill Copy', key: 'bill_copy', width: 180,
      render: (_, record) => {
        const url = record.bill_copy_url ? `${API_BASE_URL}${record.bill_copy_url}` : null
        const dataUrl = record.bill_copy_data || null
        const link = url || dataUrl
        if (!link) return <Text type="secondary">-</Text>
        const fname = record.bill_copy_name || record.bill_copy_path || `${record.bill_no || 'bill'}.pdf`
        return (
          <Space>
            <a href={link} target="_blank" rel="noreferrer">View</a>
            <a href={link} download={fname}>Download</a>
          </Space>
        )
      },
    },
    {
      title: 'Actions', key: 'actions', width: 160,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEditModal(record)}>
            Edit
          </Button>
          <Popconfirm title="Delete this bill?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const expandedRowRender = (record) => {
    const lotIndex = getPurchaseLotIndex()
    const cols = [
      { title: 'Fabric Type', dataIndex: 'fabric_type', key: 'fabric_type' },
      {
        title: 'Purchase Lot',
        key: 'purchase_lot',
        width: 180,
        render: (_, row) => {
          const lot = computePurchaseLot(row, record?.bill_date)
          return lot ? <Tag color="geekblue">{lot}</Tag> : <Text type="secondary">-</Text>
        },
      },
      {
        title: 'Available KG',
        key: 'available_kg',
        width: 130,
        render: (_, row) => {
          const lot = computePurchaseLot(row, record?.bill_date)
          const remaining = lot ? lotIndex?.[lot]?.total_kg ?? 0 : 0
          const orig = lot ? lotIndex?.[lot]?.original_kg ?? row?.kg ?? 0 : 0
          return <Text>{remaining}</Text>
        },
      },
  { title: 'Fabric Color', dataIndex: 'fabric_color', key: 'fabric_color', width: 140 },
      { title: 'Fabric Count', dataIndex: 'fabric_count', key: 'fabric_count', width: 140 },
      { title: 'Kg', dataIndex: 'kg', key: 'kg', width: 100 },
      { title: 'Price', dataIndex: 'price', key: 'price', width: 120, render: (v) => asMoney(v) },
      { title: 'Amount', dataIndex: 'amount', key: 'amount', width: 140, render: (v) => asMoney(v) },
      { title: 'GST (5%)', dataIndex: 'gst_amount', key: 'gst_amount', width: 140, render: (v) => asMoney(v) },
      { title: 'Line Total', key: 'line_total', width: 140, render: (_, r) => asMoney((r?.amount || 0) + (r?.gst_amount || 0)) },
    ]
    return (
      <Table
        columns={cols}
        dataSource={record.fabric_items || []}
        rowKey={(row) => row.id}
        pagination={false}
        size="small"
      />
    )
  }

  // --- GST ZIP download helpers ---
  const [gstMonth, setGstMonth] = useState(dayjs().month() + 1)
  const [gstYear, setGstYear] = useState(dayjs().year())

  const monthOptions = useMemo(() => (
    Array.from({ length: 12 }, (_, i) => ({ label: dayjs().month(i).format('MMMM'), value: i + 1 }))
  ), [])

  const yearOptions = useMemo(() => {
    const current = dayjs().year()
    return Array.from({ length: 7 }, (_, i) => current - i).map((y) => ({ label: String(y), value: y }))
  }, [])

  const collectAllBills = () => {
    const monthly = JSON.parse(localStorage.getItem('monthlyBills') || '[]')
    // If accessories are stored elsewhere, also include them. Try a probable key.
    const accMaybe = JSON.parse(localStorage.getItem('accessoriesBills') || '[]')
    return [...monthly, ...accMaybe]
  }

  const filterGSTBillsByMonth = (all, y, m) => {
    return (all || [])
      .filter((b) => b?.gst_bill && b?.bill_date)
      .filter((b) => {
        const d = dayjs(b.bill_date)
        return d.year() === y && d.month() + 1 === m
      })
      .filter((b) => b?.bill_copy_url || b?.bill_copy_data)
  }

  const guessExt = (name) => {
    if (!name) return ''
    const dot = name.lastIndexOf('.')
    return dot >= 0 ? name.substring(dot) : ''
  }

  const sanitize = (s) => (s || '').toString().replace(/[^a-z0-9\-_.]/gi, '_')

  const handleDownloadGSTZip = async () => {
    try {
      const all = collectAllBills()
      const filtered = filterGSTBillsByMonth(all, gstYear, gstMonth)
      if (filtered.length === 0) {
        message.info('No GST bills with bill copy found for selected month')
        return
      }
      const zip = new JSZip()
      const folderName = `GST_Bills_${gstYear}_${String(gstMonth).padStart(2, '0')}`
      const folder = zip.folder(folderName)
      const tasks = filtered.map(async (b) => {
        const ext = guessExt(b.bill_copy_name || b.bill_copy_path)
        const fname = `${sanitize(b.bill_type || 'bill')}_${sanitize(b.bill_no)}_${sanitize(b.supplier_name)}_${b.bill_date}${ext}`
        const url = b.bill_copy_url ? `${API_BASE_URL}${b.bill_copy_url}` : null
        try {
          if (url) {
            const res = await axios.get(url, { responseType: 'arraybuffer' })
            folder.file(fname, res.data)
            return
          }
        } catch {
          // fall back
        }
        const base64 = (b.bill_copy_data || '').split(',')[1] || ''
        if (base64) folder.file(fname, base64, { base64: true })
      })
      await Promise.all(tasks)
      const blob = await zip.generateAsync({ type: 'blob' })
      saveAs(blob, `${folderName}.zip`)
    } catch (e) {
      message.error('Failed to generate ZIP')
    }
  }

  return (
    <div className="monthly-bills-container">
      <Card>
        <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
          <Col>
            <Title level={2} style={{ margin: 0 }}>Monthly Bills Management</Title>
            <Text type="secondary">Record fabric bills with itemized details and auto-calculation</Text>
          </Col>
          <Col>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => setBills([...bills])} loading={loading}>Refresh</Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>Add Bill</Button>
            </Space>
          </Col>
        </Row>

        <Table
          columns={mainColumns}
          dataSource={bills}
          rowKey={(row) => row.id}
          loading={loading}
          expandable={{ expandedRowRender }}
          pagination={{ pageSize: 10, showSizeChanger: true }}
          scroll={{ x: 900 }}
        />
      </Card>

      {/* Accessories Bills Section */}
      <AccessoriesSection
        supplierOptions={supplierOptions}
        accBills={accBills}
        onChange={persistAccBills}
        onSaveSupplier={saveSupplierSuggestion}
        createSupplierIfNotExists={createSupplierIfNotExists}
      />

      {/* GST Bills ZIP Download */}
      <Card style={{ marginTop: 16 }}>
        <Row gutter={12} align="middle">
          <Col span={6}>
            <Text strong>Select Month</Text>
            <Select
              style={{ width: '100%' }}
              options={monthOptions}
              value={gstMonth}
              onChange={setGstMonth}
            />
          </Col>
          <Col span={6}>
            <Text strong>Select Year</Text>
            <Select
              style={{ width: '100%' }}
              options={yearOptions}
              value={gstYear}
              onChange={setGstYear}
            />
          </Col>
          <Col span={12}>
            <Button type="primary" onClick={handleDownloadGSTZip} icon={<DownloadOutlined />}>Download GST Bills (ZIP)</Button>
          </Col>
        </Row>
      </Card>

      <Modal
        title={editingBill ? 'Edit Fabric Bill' : 'Add Fabric Bill'}
        open={isModalVisible}
        onCancel={() => { setIsModalVisible(false); form.resetFields(); setEditingBill(null) }}
        footer={null}
        width={920}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onSubmit} initialValues={{ gst_bill: true }}>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="Bill Type" name="bill_type" initialValue={billType}>
                <Select value={billType} onChange={setBillType} disabled>
                  <Option value="fabric">Fabric Bill</Option>
                  <Option value="accessories" disabled>Accessories Bill</Option>
                  <Option value="jobwork" disabled>Jobwork Bill</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Bill Number" name="bill_no" rules={[{ required: true, message: 'Enter bill number' }]}> 
                <Input placeholder="Enter bill number" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="Bill Date" name="bill_date" rules={[{ required: true, message: 'Select bill date' }]}> 
                <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={16}>
              <Form.Item label="Supplier Name" name="supplier_name" rules={[{ required: true, message: 'Enter supplier name' }]}> 
                <AutoComplete
                  options={supplierOptions}
                  placeholder="Enter supplier name"
                  filterOption={(inputValue, option) =>
                    (option?.value || '').toLowerCase().includes((inputValue || '').toLowerCase())
                  }
                  allowClear
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="gst_bill" valuePropName="checked" label="GST Bill"> 
                <Checkbox defaultChecked>GST Bill</Checkbox>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Upload Bill Copy" name="bill_copy_path">
                <Upload {...uploadProps}>
                  <Button icon={<UploadOutlined />}>Select Bill Copy</Button>
                </Upload>
              </Form.Item>
              {/* Hidden fields to persist upload metadata */}
              <Form.Item name="bill_copy_url" hidden>
                <Input />
              </Form.Item>
              <Form.Item name="bill_copy_name" hidden>
                <Input />
              </Form.Item>
              <Form.Item name="bill_copy_data" hidden>
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Divider orientation="left">Fabric Details</Divider>

          <Form.List name="fabric_items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Row key={key} gutter={8} align="middle" style={{ marginBottom: 8 }}>
                    <Col span={5}>
                      <Form.Item {...rest} name={[name, 'fabric_type']} label="Fabric Type">
                        <AutoComplete
                          options={(fabricTypeOptions || []).map((t) => ({ value: t }))}
                          placeholder="e.g., cotton SJ"
                          filterOption={(inputValue, option) =>
                            (option?.value || '').toLowerCase().includes((inputValue || '').toLowerCase())
                          }
                          allowClear
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={4}>
                      <Form.Item {...rest} name={[name, 'fabric_count']} label="Fabric Count">
                        <AutoComplete
                          options={(fabricCountOptions || []).map((t) => ({ value: t }))}
                          placeholder="e.g., 40s"
                          filterOption={(inputValue, option) =>
                            (option?.value || '').toLowerCase().includes((inputValue || '').toLowerCase())
                          }
                          allowClear
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={5}>
                      <Form.Item {...rest} name={[name, 'fabric_color']} label="Fabric Color">
                        <AutoComplete
                          options={(colorOptions || []).map((c) => ({ value: c }))}
                          placeholder="e.g., Navy, Maroon"
                          filterOption={(inputValue, option) =>
                            (option?.value || '').toLowerCase().includes((inputValue || '').toLowerCase())
                          }
                          allowClear
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'kg']} label="Kg" rules={[{ type: 'number', min: 0, message: '>= 0' }]}> 
                        <InputNumber style={{ width: '100%' }} min={0} step={0.01} />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item {...rest} name={[name, 'price']} label="Price" rules={[{ type: 'number', min: 0, message: '>= 0' }]}> 
                        <InputNumber style={{ width: '100%' }} min={0} step={0.01} prefix="₹" />
                      </Form.Item>
                    </Col>
                    <Col span={3}>
                      <Form.Item label="Amount">
                        <Text>
                          {asMoney(((form.getFieldValue(['fabric_items', name, 'kg']) || 0) * (form.getFieldValue(['fabric_items', name, 'price']) || 0)))}
                        </Text>
                      </Form.Item>
                    </Col>
                    <Col span={1} style={{ display: 'flex', alignItems: 'flex-end' }}>
                      <Button danger onClick={() => remove(name)} icon={<DeleteOutlined />} />
                    </Col>
                  </Row>
                ))}
                <Button type="dashed" onClick={() => add({ id: Date.now(), fabric_type: '', fabric_count: '', fabric_color: '', kg: null, price: null })} icon={<PlusOutlined />}> 
                  Add Fabric Item
                </Button>
              </>
            )}
          </Form.List>

          <Divider />

          <Row justify="end" gutter={24}>
            <Col>
              <Space direction="vertical" size={2}>
                <Text type="secondary">Subtotal</Text>
                <Text strong>{asMoney(calcSubtotal)}</Text>
              </Space>
            </Col>
            <Col>
              <Space direction="vertical" size={2}>
                <Text type="secondary">GST (5%)</Text>
                <Text strong>{asMoney(gstAmount)}</Text>
              </Space>
            </Col>
            <Col>
              <Space direction="vertical" size={2}>
                <Text type="secondary">Total</Text>
                <Text strong>{asMoney(totalAmount)}</Text>
              </Space>
            </Col>
          </Row>

          <Divider />

          <Row justify="end">
            <Space>
              <Button onClick={() => { setIsModalVisible(false); form.resetFields(); setEditingBill(null) }}>Cancel</Button>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={loading}>
                {editingBill ? 'Update' : 'Save'} Bill
              </Button>
            </Space>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}

// Accessories Bills Subcomponent
function AccessoriesSection({ supplierOptions, accBills, onChange, onSaveSupplier, createSupplierIfNotExists }) {
  const [form] = Form.useForm()
  const [visible, setVisible] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const openAdd = () => {
    setEditing(null)
    setVisible(true)
    form.resetFields()
    form.setFieldsValue({
      accessory_type: '',
      supplier_name: '',
      bill_date: dayjs(),
      bill_value: null,
  gst_bill: false,
  bill_copy_path: '',
  bill_copy_url: '',
  bill_copy_name: '',
  bill_copy_data: '',
    })
  }

  const openEdit = (rec) => {
    setEditing(rec)
    setVisible(true)
    form.resetFields()
    form.setFieldsValue({
      ...rec,
      bill_date: dayjs(rec.bill_date),
    })
  }

  const handleDelete = (id) => {
    const updated = (accBills || []).filter((b) => b.id !== id)
    onChange(updated)
    message.success('Accessory bill deleted')
  }

  const uploadProps = {
    name: 'file',
    multiple: false,
    showUploadList: false,
    beforeUpload: () => false,
    onChange: (info) => {
      const file = info.file?.originFileObj || info.file
      if (file) {
        const fd = new FormData()
        fd.append('file', file)
        axios
          .post('/api/v1/master-data/uploads/bill-copy', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
          .then((res) => {
            const { url, path } = res?.data || {}
            if (url) {
              form.setFieldsValue({
                bill_copy_path: path || file.name,
                bill_copy_url: url,
                bill_copy_name: file.name,
                bill_copy_data: undefined,
              })
              form
                .validateFields()
                .then(() => form.submit())
                .catch(() => {
                  message.success('Bill copy uploaded. Complete the form to save.')
                })
            } else {
              message.error('Failed to upload bill copy')
            }
          })
          .catch(() => message.error('Failed to upload bill copy'))
      }
    },
  }

  const onSubmit = async (values) => {
    try {
      setSaving(true)
      const supplierName = values.supplier_name?.trim()
      onSaveSupplier(supplierName)
      createSupplierIfNotExists(supplierName)
      const entry = {
        id: editing ? editing.id : Date.now(),
        bill_type: 'accessories',
        accessory_type: values.accessory_type || '',
        supplier_name: supplierName,
        bill_date: dayjs(values.bill_date).format('YYYY-MM-DD'),
        bill_value: Number(values.bill_value) || 0,
        gst_bill: !!values.gst_bill,
        bill_copy_path: values.bill_copy_path || '',
        bill_copy_url: values.bill_copy_url || '',
        bill_copy_name: values.bill_copy_name || '',
        bill_copy_data: values.bill_copy_data || '',
        created_at: editing?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      const updated = editing
        ? (accBills || []).map((b) => (b.id === editing.id ? entry : b))
        : [...(accBills || []), entry]
      onChange(updated)
      message.success(editing ? 'Accessory bill updated' : 'Accessory bill added')
      setVisible(false)
      form.resetFields()
      setEditing(null)
    } catch {
      message.error('Failed to save accessory bill')
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { title: 'Type of Accessories', dataIndex: 'accessory_type', key: 'accessory_type', width: 220 },
    { title: 'Supplier', dataIndex: 'supplier_name', key: 'supplier_name', width: 200 },
    { title: 'Bill Date', dataIndex: 'bill_date', key: 'bill_date', width: 140, render: (d) => dayjs(d).format('DD/MM/YYYY') },
    { title: 'GST Bill', dataIndex: 'gst_bill', key: 'gst_bill', width: 100, render: (v) => <Tag color={v ? 'green' : 'orange'}>{v ? 'Yes' : 'No'}</Tag> },
    { title: 'Bill Value', dataIndex: 'bill_value', key: 'bill_value', width: 130, render: (v) => (v || v === 0 ? `₹${Number(v).toFixed(2)}` : '-') },
    {
      title: 'Bill Copy', key: 'bill_copy', width: 180,
      render: (_, record) => {
        const url = record.bill_copy_url ? `${API_BASE_URL}${record.bill_copy_url}` : null
        const dataUrl = record.bill_copy_data || null
        const link = url || dataUrl
        if (!link) return <Text type="secondary">-</Text>
        const fname = record.bill_copy_name || record.bill_copy_path || `${record.accessory_type || 'accessory'}.pdf`
        return (
          <Space>
            <a href={link} target="_blank" rel="noreferrer">View</a>
            <a href={link} download={fname}>Download</a>
          </Space>
        )
      },
    },
    {
      title: 'Actions', key: 'actions', width: 160,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete this bill?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <Card style={{ marginTop: 16 }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Title level={4} style={{ margin: 0 }}>Accessories Bills</Title>
          <Text type="secondary">Quickly add and list accessories bills</Text>
        </Col>
        <Col>
          <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>Add Accessories Bill</Button>
        </Col>
      </Row>

      <Table
        columns={columns}
        dataSource={accBills}
        rowKey={(row) => row.id}
        pagination={{ pageSize: 10, showSizeChanger: true }}
        scroll={{ x: 900 }}
      />

      <Modal
        title={editing ? 'Edit Accessories Bill' : 'Add Accessories Bill'}
        open={visible}
        onCancel={() => { setVisible(false); form.resetFields(); setEditing(null) }}
        footer={null}
        width={700}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={onSubmit}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Type of Accessories" name="accessory_type" rules={[{ required: true, message: 'Enter type of accessories' }]}>
                <Input placeholder="e.g., Buttons, Zips" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Bill Date" name="bill_date" rules={[{ required: true, message: 'Select bill date' }]}>
                <DatePicker style={{ width: '100%' }} defaultValue={dayjs()} />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Supplier Name" name="supplier_name" rules={[{ required: true, message: 'Enter supplier name' }]}>
                <AutoComplete
                  options={supplierOptions}
                  placeholder="Enter supplier name"
                  filterOption={(inputValue, option) => (option?.value || '').toLowerCase().includes((inputValue || '').toLowerCase())}
                  allowClear
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Bill Value" name="bill_value" rules={[{ required: true, message: 'Enter bill value' }]}>
                <InputNumber style={{ width: '100%' }} min={0} step={0.01} prefix="₹" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="gst_bill" valuePropName="checked" label="GST Bill">
                <Checkbox>GST Bill</Checkbox>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="Upload Bill Copy" name="bill_copy_path">
                <Upload {...uploadProps}>
                  <Button icon={<UploadOutlined />}>Select Bill Copy</Button>
                </Upload>
              </Form.Item>
              {/* Hidden fields to persist upload metadata */}
              <Form.Item name="bill_copy_url" hidden>
                <Input />
              </Form.Item>
              <Form.Item name="bill_copy_name" hidden>
                <Input />
              </Form.Item>
              <Form.Item name="bill_copy_data" hidden>
                <Input />
              </Form.Item>
            </Col>
          </Row>

          <Divider />
          <Row justify="end">
            <Space>
              <Button onClick={() => { setVisible(false); form.resetFields(); setEditing(null) }}>Cancel</Button>
              <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={saving}>{editing ? 'Update' : 'Save'} Bill</Button>
            </Space>
          </Row>
        </Form>
      </Modal>
    </Card>
  )
}
