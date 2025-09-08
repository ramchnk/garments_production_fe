import React, { useState, useEffect } from 'react'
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
  Popconfirm,
  Checkbox,
  Upload,
  Divider,
} from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
  UploadOutlined,
  MinusOutlined,
  EyeOutlined,
} from '@ant-design/icons'
import axios from 'axios'
import dayjs from 'dayjs'

const { Title, Text } = Typography

// Remove Option since we're not using Select anymore

// Configure axios base URL
const API_BASE_URL = (import.meta?.env?.VITE_API_ROOT || '')
axios.defaults.baseURL = API_BASE_URL

const FabricBills = () => {
  const [form] = Form.useForm()
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingBill, setEditingBill] = useState(null)
  const [fabricBills, setFabricBills] = useState([])
  const [supplierNames, setSupplierNames] = useState([]) // Store supplier names for manual entry
  const [fabricSuppliers, setFabricSuppliers] = useState([]) // Store fabric suppliers from database
  const [loading, setLoading] = useState(false)
  const [fabricItems, setFabricItems] = useState([{ id: Date.now() }])

  // Load data on component mount
  useEffect(() => {
    fetchFabricBills()
    // Make fabric suppliers fetching optional - fabric bills work without it
    fetchFabricSuppliers().catch(() => {
      console.log('Fabric suppliers not available, using manual entry only')
    })
    loadSupplierNames()
  }, [])

  const fetchFabricBills = async () => {
    try {
      setLoading(true)
      const response = await axios.get('/api/v1/master-data/fabric-bills/')
      setFabricBills(response.data)
    } catch (error) {
      message.error('Failed to load fabric bills')
      console.error('Error fetching fabric bills:', error)
    } finally {
      setLoading(false)
    }
  }

  // No longer fetching suppliers from database - using manual entry only

  const fetchFabricSuppliers = async () => {
    try {
      const response = await axios.get('/api/v1/master-data/suppliers/')
      // Filter only fabric suppliers
      const fabricSuppliersOnly = response.data.filter(supplier => 
        supplier.supplier_type === 'fabric'
      )
      setFabricSuppliers(fabricSuppliersOnly)
    } catch (error) {
      console.error('Error fetching fabric suppliers:', error)
      // Don't show error message as this is not critical
      // Set empty array if API fails
      setFabricSuppliers([])
    }
  }

  // Load supplier names from localStorage
  const loadSupplierNames = () => {
    const savedNames = localStorage.getItem('fabric_supplier_names')
    if (savedNames) {
      setSupplierNames(JSON.parse(savedNames))
    }
    // No default suppliers needed - they come from database now
  }

  // Save supplier name to localStorage
  const saveSupplierName = (supplierName) => {
    if (!supplierName || supplierName.trim() === '') return
    
    const trimmedName = supplierName.trim()
    const currentNames = JSON.parse(localStorage.getItem('fabric_supplier_names') || '[]')
    
    // Check if name already exists (case-insensitive)
    const exists = currentNames.some(name => 
      name.toLowerCase() === trimmedName.toLowerCase()
    )
    
    if (!exists) {
      const updatedNames = [...currentNames, trimmedName]
      localStorage.setItem('fabric_supplier_names', JSON.stringify(updatedNames))
      setSupplierNames(updatedNames)
    }
  }

  // Calculate fabric amount (kg * price)
  const calculateFabricAmount = (kg, pricePerKg) => {
    if (!kg || !pricePerKg) return 0
    return (parseFloat(kg) * parseFloat(pricePerKg)).toFixed(2)
  }

  // Calculate GST amount
  const calculateGSTAmount = (fabricAmount, gstPercentage, isGSTBill) => {
    if (!isGSTBill || !fabricAmount || !gstPercentage) return 0
    return (parseFloat(fabricAmount) * parseFloat(gstPercentage) / 100).toFixed(2)
  }

  // Add new fabric item row
  const addFabricItem = () => {
    setFabricItems([...fabricItems, { id: Date.now() }])
  }

  // Remove fabric item row
  const removeFabricItem = (id) => {
    if (fabricItems.length > 1) {
      setFabricItems(fabricItems.filter(item => item.id !== id))
    }
  }

  // Handle form submission
  const handleSubmit = async (values) => {
    try {
      setLoading(true)
      
      // Get fabric items from form
      const formFabricItems = fabricItems.map(item => ({
        fabric_type: values[`fabric_type_${item.id}`],
        fabric_counts: values[`fabric_counts_${item.id}`],
        kg: parseFloat(values[`kg_${item.id}`] || 0),
        price_per_kg: parseFloat(values[`price_per_kg_${item.id}`] || 0),
      })).filter(item => item.fabric_type && item.fabric_counts && item.kg && item.price_per_kg)

      if (formFabricItems.length === 0) {
        message.error('Please add at least one fabric item')
        return
      }

      const fabricBillData = {
        bill_no: values.bill_no,
        supplier_id: null, // Always null - let backend handle supplier creation
        supplier_name: values.supplier_name, // Use the correct field name
        bill_date: values.bill_date.format('YYYY-MM-DD'),
        is_gst_bill: values.is_gst_bill || false,
        gst_percentage: values.is_gst_bill ? (values.gst_percentage || 5.0) : 0.0,
        bill_file_path: values.bill_file_path || null,
        fabric_items: formFabricItems
      }

      // Save supplier name for future manual suggestions (if it's not already in database)
      if (values.supplier_name && (!fabricSuppliers || !fabricSuppliers.some(supplier => 
        supplier.supplier_name && supplier.supplier_name.toLowerCase() === values.supplier_name.toLowerCase()
      ))) {
        saveSupplierName(values.supplier_name)
      }

      if (editingBill) {
        await axios.put(`/api/v1/master-data/fabric-bills/${editingBill.id}`, fabricBillData)
        message.success('Fabric bill updated successfully')
      } else {
        await axios.post('/api/v1/master-data/fabric-bills/', fabricBillData)
        message.success('Fabric bill created successfully')
      }

      setIsModalVisible(false)
      setEditingBill(null)
      form.resetFields()
      setFabricItems([{ id: Date.now() }])
      fetchFabricBills()
      // Optionally refresh suppliers - don't fail if this doesn't work
      fetchFabricSuppliers().catch(() => {
        console.log('Could not refresh fabric suppliers')
      })
    } catch (error) {
      message.error('Failed to save fabric bill')
      console.error('Error saving fabric bill:', error)
    } finally {
      setLoading(false)
    }
  }

  // Handle edit
  const handleEdit = (bill) => {
    setEditingBill(bill)
    setIsModalVisible(true)
    
    // Set form values
    const formValues = {
      bill_no: bill.bill_no,
      supplier_id: bill.supplier_id,
      bill_date: dayjs(bill.bill_date),
      is_gst_bill: bill.is_gst_bill,
      gst_percentage: bill.gst_percentage,
    }

    // Set fabric items
    if (bill.fabric_items && bill.fabric_items.length > 0) {
      const items = bill.fabric_items.map((item, index) => ({ id: Date.now() + index }))
      setFabricItems(items)
      
      bill.fabric_items.forEach((item, index) => {
        const itemId = items[index].id
        formValues[`fabric_type_${itemId}`] = item.fabric_type
        formValues[`fabric_counts_${itemId}`] = item.fabric_counts
        formValues[`kg_${itemId}`] = item.kg
        formValues[`price_per_kg_${itemId}`] = item.price_per_kg
      })
    }

    form.setFieldsValue(formValues)
  }

  // Handle delete
  const handleDelete = async (billId) => {
    try {
      await axios.delete(`/api/v1/master-data/fabric-bills/${billId}`)
      message.success('Fabric bill deleted successfully')
      fetchFabricBills()
    } catch (error) {
      message.error('Failed to delete fabric bill')
      console.error('Error deleting fabric bill:', error)
    }
  }

  // Handle reset
  const handleReset = () => {
    form.resetFields()
    setEditingBill(null)
    setFabricItems([{ id: Date.now() }])
  }

  const columns = [
    {
      title: 'Bill No',
      dataIndex: 'bill_no',
      key: 'bill_no',
      width: 120,
    },
    {
      title: 'Supplier',
      dataIndex: ['supplier', 'name'],
      key: 'supplier_name',
      width: 200,
      render: (supplierName, record) => {
        // Display supplier name from either supplier object or direct supplier_name field
        return record.supplier?.name || record.supplier_name || 'N/A'
      },
    },
    {
      title: 'Bill Date',
      dataIndex: 'bill_date',
      key: 'bill_date',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
    },
    {
      title: 'GST Bill',
      dataIndex: 'is_gst_bill',
      key: 'is_gst_bill',
      width: 80,
      render: (isGST) => (
        <Tag color={isGST ? 'green' : 'default'}>
          {isGST ? 'YES' : 'NO'}
        </Tag>
      ),
    },
    {
      title: 'Total Amount',
      dataIndex: 'total_bill_amount',
      key: 'total_bill_amount',
      width: 120,
      render: (amount) => `₹${parseFloat(amount).toLocaleString()}`,
    },
    {
      title: 'Fabric Items',
      dataIndex: 'fabric_items',
      key: 'fabric_items_count',
      width: 100,
      render: (items) => items ? items.length : 0,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => showBillDetails(record)}
            title="View Details"
          />
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            title="Edit"
          />
          <Popconfirm
            title="Are you sure you want to delete this fabric bill?"
            onConfirm={() => handleDelete(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="text" danger icon={<DeleteOutlined />} title="Delete" />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  // Show bill details in collapse format
  const showBillDetails = (bill) => {
    Modal.info({
      title: `Fabric Bill Details - ${bill.bill_no}`,
      width: 800,
      content: (
        <div>
          <Row gutter={16}>
            <Col span={12}>
              <Text strong>Supplier: </Text>{bill.supplier?.name || bill.supplier_name || 'N/A'}
            </Col>
            <Col span={12}>
              <Text strong>Date: </Text>{dayjs(bill.bill_date).format('DD/MM/YYYY')}
            </Col>
          </Row>
          <Row gutter={16} style={{ marginTop: 8 }}>
            <Col span={12}>
              <Text strong>GST Bill: </Text>{bill.is_gst_bill ? 'Yes' : 'No'}
            </Col>
            <Col span={12}>
              <Text strong>GST %: </Text>{bill.gst_percentage}%
            </Col>
          </Row>
          <Divider />
          <Title level={5}>Fabric Items:</Title>
          <Table
            size="small"
            dataSource={bill.fabric_items || []}
            rowKey="id"
            pagination={false}
            columns={[
              { title: 'Fabric Type', dataIndex: 'fabric_type', key: 'fabric_type' },
              { title: 'Counts', dataIndex: 'fabric_counts', key: 'fabric_counts' },
              { title: 'KG', dataIndex: 'kg', key: 'kg', render: (kg) => parseFloat(kg).toFixed(3) },
              { title: 'Price/KG', dataIndex: 'price_per_kg', key: 'price_per_kg', render: (price) => `₹${parseFloat(price).toFixed(2)}` },
              { title: 'Fabric Amount', dataIndex: 'fabric_amount', key: 'fabric_amount', render: (amount) => `₹${parseFloat(amount).toFixed(2)}` },
              { title: 'GST Amount', dataIndex: 'gst_amount', key: 'gst_amount', render: (amount) => `₹${parseFloat(amount).toFixed(2)}` },
              { title: 'Total', dataIndex: 'total_amount', key: 'total_amount', render: (amount) => `₹${parseFloat(amount).toFixed(2)}` },
            ]}
          />
          <Divider />
          <Row gutter={16}>
            <Col span={8}>
              <Text strong>Total Fabric Amount: </Text>₹{parseFloat(bill.total_fabric_amount).toFixed(2)}
            </Col>
            <Col span={8}>
              <Text strong>Total GST Amount: </Text>₹{parseFloat(bill.total_gst_amount).toFixed(2)}
            </Col>
            <Col span={8}>
              <Text strong>Total Bill Amount: </Text>₹{parseFloat(bill.total_bill_amount).toFixed(2)}
            </Col>
          </Row>
        </div>
      ),
    })
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Fabric Bills Management</Title>
            <p>Manage fabric bills with detailed fabric information and automatic calculations</p>
          </div>
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => setIsModalVisible(true)}
          >
            Add Fabric Bill
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={fabricBills}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1200 }}
          pagination={{
            total: fabricBills.length,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} fabric bills`,
          }}
        />
      </Card>

      {/* Add/Edit Fabric Bill Modal */}
      <Modal
        title={editingBill ? 'Edit Fabric Bill' : 'Add Fabric Bill'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false)
          setEditingBill(null)
          handleReset()
        }}
        footer={null}
        width={1000}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            bill_date: dayjs(),
            is_gst_bill: false,
            gst_percentage: 5.0,
          }}
        >
          {/* Basic Bill Information */}
          <Card size="small" title="Bill Information" style={{ marginBottom: 16 }}>
            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Bill Number"
                  name="bill_no"
                  rules={[{ required: true, message: 'Please enter bill number' }]}
                >
                  <Input placeholder="Enter bill number" />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Supplier Name"
                  name="supplier_name"
                  rules={[{ required: true, message: 'Please enter supplier name' }]}
                >
                  <Input 
                    placeholder="Type supplier name" 
                    list="supplier-suggestions"
                    autoComplete="off"
                  />
                  <datalist id="supplier-suggestions">
                    {/* Show existing fabric suppliers first (if available) */}
                    {fabricSuppliers && fabricSuppliers.length > 0 && fabricSuppliers.map((supplier) => (
                      <option key={`existing-${supplier.id}`} value={supplier.supplier_name} />
                    ))}
                    {/* Show manually entered supplier names */}
                    {supplierNames && supplierNames.length > 0 && supplierNames
                      .filter(name => !fabricSuppliers.some(supplier => 
                        supplier.supplier_name && supplier.supplier_name.toLowerCase() === name.toLowerCase()
                      ))
                      .map((name, index) => (
                        <option key={`manual-${index}`} value={name} />
                      ))}
                  </datalist>
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Bill Date"
                  name="bill_date"
                  rules={[{ required: true, message: 'Please select bill date' }]}
                >
                  <DatePicker 
                    style={{ width: '100%' }}
                    format="DD/MM/YYYY"
                  />
                </Form.Item>
              </Col>
            </Row>

            <Row gutter={16}>
              <Col xs={24} sm={8}>
                <Form.Item
                  name="is_gst_bill"
                  valuePropName="checked"
                >
                  <Checkbox>GST Bill</Checkbox>
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="GST Percentage (%)"
                  name="gst_percentage"
                >
                  <InputNumber
                    min={0}
                    max={100}
                    step={0.1}
                    style={{ width: '100%' }}
                    disabled={!Form.useWatch('is_gst_bill', form)}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} sm={8}>
                <Form.Item
                  label="Upload Bill Copy"
                  name="bill_file"
                  valuePropName="fileList"
                  getValueFromEvent={(e) => e?.fileList}
                >
                  <Upload
                    beforeUpload={() => false}
                    maxCount={1}
                    accept=".pdf,.jpg,.jpeg,.png"
                  >
                    <Button icon={<UploadOutlined />}>Select File</Button>
                  </Upload>
                </Form.Item>
              </Col>
            </Row>
          </Card>

          {/* Fabric Items */}
          <Card size="small" title="Fabric Details" style={{ marginBottom: 16 }}>
            {fabricItems.map((item, index) => (
              <Card 
                key={item.id}
                size="small" 
                type="inner" 
                title={`Fabric Item ${index + 1}`}
                style={{ marginBottom: 16 }}
                extra={
                  fabricItems.length > 1 && (
                    <Button 
                      type="text" 
                      danger 
                      icon={<MinusOutlined />} 
                      onClick={() => removeFabricItem(item.id)}
                    />
                  )
                }
              >
                <Row gutter={16}>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item
                      label="Fabric Type"
                      name={`fabric_type_${item.id}`}
                      rules={[{ required: true, message: 'Required' }]}
                    >
                      <Input placeholder="Cotton, Polyester, etc." />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item
                      label="Fabric Counts"
                      name={`fabric_counts_${item.id}`}
                      rules={[{ required: true, message: 'Required' }]}
                    >
                      <Input placeholder="40s, 60s, etc." />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item
                      label="Weight (KG)"
                      name={`kg_${item.id}`}
                      rules={[{ required: true, message: 'Required' }]}
                    >
                      <InputNumber
                        min={0}
                        step={0.001}
                        style={{ width: '100%' }}
                        placeholder="0.000"
                        precision={3}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12} md={6}>
                    <Form.Item
                      label="Price per KG (₹)"
                      name={`price_per_kg_${item.id}`}
                      rules={[{ required: true, message: 'Required' }]}
                    >
                      <InputNumber
                        min={0}
                        step={0.01}
                        style={{ width: '100%' }}
                        placeholder="0.00"
                        precision={2}
                      />
                    </Form.Item>
                  </Col>
                </Row>

                {/* Real-time calculation display */}
                <Form.Item shouldUpdate>
                  {() => {
                    const kg = form.getFieldValue(`kg_${item.id}`)
                    const pricePerKg = form.getFieldValue(`price_per_kg_${item.id}`)
                    const fabricAmount = calculateFabricAmount(kg, pricePerKg)
                    const isGSTBill = form.getFieldValue('is_gst_bill')
                    const gstPercentage = form.getFieldValue('gst_percentage') || 5
                    const gstAmount = calculateGSTAmount(fabricAmount, gstPercentage, isGSTBill)
                    const totalAmount = (parseFloat(fabricAmount) + parseFloat(gstAmount)).toFixed(2)

                    return (
                      <Row gutter={16} style={{ backgroundColor: '#f5f5f5', padding: '8px', borderRadius: '4px' }}>
                        <Col span={8}>
                          <Text strong>Fabric Amount: ₹{fabricAmount}</Text>
                        </Col>
                        <Col span={8}>
                          <Text strong>GST Amount: ₹{gstAmount}</Text>
                        </Col>
                        <Col span={8}>
                          <Text strong>Total: ₹{totalAmount}</Text>
                        </Col>
                      </Row>
                    )
                  }}
                </Form.Item>
              </Card>
            ))}

            <Button 
              type="dashed" 
              onClick={addFabricItem} 
              icon={<PlusOutlined />}
              style={{ width: '100%' }}
            >
              Add Fabric Item
            </Button>
          </Card>

          {/* Total Bill Summary */}
          <Card size="small" title="Bill Summary" style={{ marginBottom: 16 }}>
            <Form.Item shouldUpdate>
              {() => {
                let totalFabricAmount = 0
                let totalGSTAmount = 0
                
                fabricItems.forEach(item => {
                  const kg = form.getFieldValue(`kg_${item.id}`) || 0
                  const pricePerKg = form.getFieldValue(`price_per_kg_${item.id}`) || 0
                  const fabricAmount = parseFloat(calculateFabricAmount(kg, pricePerKg))
                  const isGSTBill = form.getFieldValue('is_gst_bill')
                  const gstPercentage = form.getFieldValue('gst_percentage') || 5
                  const gstAmount = parseFloat(calculateGSTAmount(fabricAmount, gstPercentage, isGSTBill))
                  
                  totalFabricAmount += fabricAmount
                  totalGSTAmount += gstAmount
                })

                const grandTotal = totalFabricAmount + totalGSTAmount

                return (
                  <Row gutter={16}>
                    <Col span={8}>
                      <Text strong style={{ fontSize: '16px' }}>
                        Total Fabric Amount: ₹{totalFabricAmount.toFixed(2)}
                      </Text>
                    </Col>
                    <Col span={8}>
                      <Text strong style={{ fontSize: '16px' }}>
                        Total GST Amount: ₹{totalGSTAmount.toFixed(2)}
                      </Text>
                    </Col>
                    <Col span={8}>
                      <Text strong style={{ fontSize: '18px', color: '#1890ff' }}>
                        Grand Total: ₹{grandTotal.toFixed(2)}
                      </Text>
                    </Col>
                  </Row>
                )
              }}
            </Form.Item>
          </Card>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={handleReset} icon={<ReloadOutlined />}>
                Reset
              </Button>
              <Button onClick={() => setIsModalVisible(false)}>
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
                loading={loading}
              >
                {editingBill ? 'Update' : 'Save'} Fabric Bill
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default FabricBills
