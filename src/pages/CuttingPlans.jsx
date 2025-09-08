import React, { useEffect, useState } from 'react'
import {
  Card,
  Table,
  Button,
  Form,
  Select,
  Space,
  message,
  Typography,
  Row,
  Col,
  Modal,
  Upload,
  Divider,
  Popconfirm,
  Tag,
  InputNumber,
} from 'antd'
import {
  PlusOutlined,
  DownloadOutlined,
  UploadOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons'
import axios from 'axios'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { Option } = Select

const API_BASE_URL = (import.meta?.env?.VITE_API_ROOT || '')
axios.defaults.baseURL = API_BASE_URL

export default function CuttingPlans() {
  const [form] = Form.useForm()
  const [categories, setCategories] = useState([])
  const [productDetails, setProductDetails] = useState([])
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [cuttingPlans, setCuttingPlans] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploadModalVisible, setUploadModalVisible] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [editingPlan, setEditingPlan] = useState(null)

  // Load data on component mount
  useEffect(() => {
    loadCategories()
    loadCuttingPlans()
  }, [])

  const loadCategories = async () => {
    try {
      // Fetch product details to get categories
      const response = await axios.get('/api/v1/master-data/product-details/')
      const productDetails = response.data || []
      
      // Extract unique categories from product details (actual API format)
      const uniqueCategories = []
      const seenCategories = new Set()
      
      productDetails.forEach(product => {
        const categoryName = product.category_name || product.category?.name
        if (categoryName && !seenCategories.has(categoryName)) {
          seenCategories.add(categoryName)
          uniqueCategories.push({
            id: uniqueCategories.length + 1, // Generate simple ID
            name: categoryName,
            code: categoryName.replace(/\s+/g, '_').toUpperCase(),
            description: `${categoryName} category`
          })
        }
      })
      
      setCategories(uniqueCategories)
    } catch (error) {
      console.error('Failed to load categories from product details:', error)
      // Fallback to mock categories for testing
      setCategories([
        { id: 1, name: 'Night Set', code: 'NS', description: 'Night wear sets' },
        { id: 2, name: 'Day Wear', code: 'DW', description: 'Day wear items' }
      ])
    }
  }

  const loadProductDetails = async (categoryId) => {
    try {
      const response = await axios.get(`/api/v1/master-data/product-details/`)
      const allProducts = response.data || []
      
      // Filter products by selected category name (since we don't have category.id in response)
      const selectedCategoryName = categories.find(cat => cat.id === categoryId)?.name
      const filteredProducts = selectedCategoryName 
        ? allProducts.filter(product => product.category_name === selectedCategoryName)
        : allProducts
      
      setProductDetails(filteredProducts)
    } catch (error) {
      console.error('Failed to load product details:', error)
      // Fallback to mock data for template generation
      const mockProducts = [{
        id: 1,
        category_name: 'Night Sets',
        sub_category: 'Top',
        style_no: 'A748-T',
        colors: 'choco,maroon,stone'
      }]
      setProductDetails(mockProducts)
    }
  }

  const loadCuttingPlans = () => {
    try {
      const saved = localStorage.getItem('cuttingPlans')
      if (saved) {
        const plans = JSON.parse(saved)
        console.log('Loaded cutting plans:', plans)
        setCuttingPlans(plans)
      }
    } catch (error) {
      console.error('Failed to load cutting plans:', error)
    }
  }

  const saveCuttingPlans = (plans) => {
    try {
      localStorage.setItem('cuttingPlans', JSON.stringify(plans))
      setCuttingPlans(plans)
    } catch (error) {
      console.error('Failed to save cutting plans:', error)
    }
  }

  const handleCategoryChange = async (categoryId) => {
    setSelectedCategory(categoryId)
    if (categoryId) {
      await loadProductDetails(categoryId)
    } else {
      setProductDetails([])
    }
  }

  const downloadTemplate = () => {
    if (!selectedCategory) {
      message.warning('Please select a category first')
      return
    }

    try {
      // Create template data similar to the image format
      const templateData = []
      
      if (productDetails.length === 0) {
        // Use fallback data if no products loaded
        const mockData = [
          { category: 'night set', sub_categ: 'top', style_no: 'A748', color: 'choco' },
          { category: 'night set', sub_categ: 'top', style_no: 'A748', color: 'maroon' },
          { category: 'night set', sub_categ: 'top', style_no: 'A748', color: 'stone' }
        ]
        
        mockData.forEach(item => {
          templateData.push({
            'Category': item.category,
            'sub_categ': item.sub_categ,
            'style_no': item.style_no,
            'color': item.color,
            'total_pcs': '',
            'S': '',
            'M': '',
            'L': '',
            'XL': '',
            '2XL': '',
            '3XL': ''
          })
        })
      } else {
        productDetails.forEach(product => {
          // Use actual API response format
          const colors = product.colors ? product.colors.split(',').map(c => c.trim()) : ['choco', 'maroon', 'stone']
          
          colors.forEach(color => {
            templateData.push({
              'Category': product.category_name || 'category',
              'sub_categ': product.sub_category || 'sub_category',
              'style_no': product.style_no || 'style',
              'color': color,
              'total_pcs': '',
              'S': '',
              'M': '',
              'L': '',
              'XL': '',
              '2XL': '',
              '3XL': ''
            })
          })
        })
      }

      // Create workbook and worksheet
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(templateData)
      
      // Set column widths
      ws['!cols'] = [
        { wch: 15 }, // Category
        { wch: 12 }, // sub_categ
        { wch: 10 }, // style_no
        { wch: 10 }, // color
        { wch: 12 }, // total_pcs
        { wch: 8 },  // S
        { wch: 8 },  // M
        { wch: 8 },  // L
        { wch: 8 },  // XL
        { wch: 8 },  // 2XL
        { wch: 8 }   // 3XL
      ]
      
      // Add the worksheet to workbook
      XLSX.utils.book_append_sheet(wb, ws, 'Cutting Plan Template')
      
      // Generate buffer and save file
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      const categoryName = categories.find(c => c.id === selectedCategory)?.name || 'category'
      const fileName = `cutting_plan_template_${categoryName.replace(/\s+/g, '_')}_${dayjs().format('YYYY-MM-DD')}.xlsx`
      
      saveAs(new Blob([wbout], { type: 'application/octet-stream' }), fileName)
      message.success('Template downloaded successfully')
      
    } catch (error) {
      console.error('Error generating template:', error)
      message.error('Failed to generate template')
    }
  }

  const handleUpload = (info) => {
    const file = info.file.originFileObj || info.file
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet)

        const newPlans = processUploadedData(jsonData)
        console.log('New plans created:', newPlans)
        
        if (newPlans.length > 0) {
          const updatedPlans = [...cuttingPlans, ...newPlans]
          console.log('Updated plans to save:', updatedPlans)
          setCuttingPlans(updatedPlans)
          saveCuttingPlans(updatedPlans)
          message.success(`${newPlans.length} cutting plan(s) created successfully`)
        } else {
          message.warning('No valid data found in uploaded file')
        }
        
        setUploadModalVisible(false)
        
      } catch (error) {
        console.error('Error processing uploaded file:', error)
        message.error('Failed to process uploaded file')
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const processUploadedData = (data) => {
    try {
      const newPlans = []
      const sizeColumns = ['S', 'M', 'L', 'XL', '2XL', '3XL']
      
      // Get the starting CT number for this batch
      let ctCounter = getNextCTNumber()
      
      data.forEach(row => {
        if (!row.total_pcs) return
        
        const totalPcs = parseInt(row.total_pcs) || 0
        if (totalPcs === 0) return
        
        // Extract size ratios from individual columns
        const ratios = {}
        let totalRatio = 0
        
        sizeColumns.forEach(size => {
          const ratio = parseInt(row[size]) || 0
          if (ratio > 0) {
            ratios[size] = ratio
            totalRatio += ratio
          }
        })
        
        if (totalRatio === 0) return
        
        // Calculate quantities for each size (only include sizes with quantity > 0)
        const sizeQuantities = {}
        sizeColumns.forEach(size => {
          const ratio = ratios[size] || 0
          if (ratio > 0) {
            const quantity = Math.round((totalPcs / totalRatio) * ratio)
            if (quantity > 0) {
              sizeQuantities[size] = quantity
            }
          }
        })

        const plan = {
          id: Date.now() + Math.random(),
          ct_number: `CT${String(ctCounter).padStart(4, '0')}`,
          date: dayjs().format('YYYY-MM-DD'),
          category: row.Category,
          sub_category: row.sub_categ,
          style_no: row.style_no,
          color: row.color,
          total_pcs: totalPcs,
          size_ratios: ratios,
          size_quantities: sizeQuantities,
          status: 'Yet to Cut'
        }

        newPlans.push(plan)
        ctCounter++ // Increment for next plan
      })

      return newPlans
      
    } catch (error) {
      console.error('Error processing uploaded data:', error)
      throw error
    }
  }

  const getNextCTNumber = () => {
    const lastPlan = cuttingPlans
      .sort((a, b) => b.ct_number.localeCompare(a.ct_number))[0]
    
    if (!lastPlan) return 1
    
    const lastNumber = parseInt(lastPlan.ct_number.replace('CT', ''))
    return lastNumber + 1
  }

  const handleEditPlan = (plan) => {
    setEditingPlan(plan)
    form.setFieldsValue({
      total_pcs: plan.total_pcs,
      ...plan.size_ratios
    })
    setEditModalVisible(true)
  }

  const handleUpdatePlan = (values) => {
    try {
      const totalRatio = Object.keys(editingPlan.size_ratios).reduce((sum, size) => {
        return sum + (parseInt(values[size]) || 0)
      }, 0)

      if (totalRatio === 0) {
        message.error('Total ratio cannot be zero')
        return
      }

      // Recalculate quantities
      const updatedSizeQuantities = {}
      Object.keys(editingPlan.size_ratios).forEach(size => {
        const ratio = parseInt(values[size]) || 0
        const quantity = Math.round((values.total_pcs / totalRatio) * ratio)
        updatedSizeQuantities[size] = quantity
      })

      const updatedPlan = {
        ...editingPlan,
        total_pcs: values.total_pcs,
        size_ratios: Object.keys(editingPlan.size_ratios).reduce((acc, size) => {
          acc[size] = parseInt(values[size]) || 0
          return acc
        }, {}),
        size_quantities: updatedSizeQuantities,
        updated_at: new Date().toISOString()
      }

      const updatedPlans = cuttingPlans.map(plan => 
        plan.id === editingPlan.id ? updatedPlan : plan
      )
      
      saveCuttingPlans(updatedPlans)
      setEditModalVisible(false)
      setEditingPlan(null)
      form.resetFields()
      message.success('Cutting plan updated successfully')
      
    } catch (error) {
      console.error('Error updating plan:', error)
      message.error('Failed to update cutting plan')
    }
  }

  const handleDeletePlan = (planId) => {
    const updatedPlans = cuttingPlans.filter(plan => plan.id !== planId)
    saveCuttingPlans(updatedPlans)
    message.success('Cutting plan deleted successfully')
  }

  const formatSizeRatios = (ratios) => {
    return Object.entries(ratios || {})
      .filter(([size, ratio]) => ratio > 0)
      .map(([size, ratio]) => `${size}:${ratio}`)
      .join(' ')
  }

  const formatSizeQuantities = (quantities) => {
    return Object.entries(quantities || {})
      .filter(([size, qty]) => qty > 0)
      .map(([size, qty]) => `${size}:${qty}`)
      .join(' ')
  }

  const uploadProps = {
    name: 'file',
    multiple: false,
    showUploadList: false,
    beforeUpload: () => false,
    accept: '.xlsx,.xls',
    onChange: handleUpload
  }

  const columns = [
    {
      title: 'CT No',
      dataIndex: 'ct_number',
      key: 'ct_number',
      width: 100,
      render: (text) => <Text strong>{text}</Text>
    },
    {
      title: 'Date',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY')
    },
    {
      title: 'Category/Sub Category',
      key: 'category_info',
      width: 200,
      render: (_, record) => (
        <div>
          <div>{record.category}</div>
          <Text type="secondary" style={{ fontSize: '12px' }}>{record.sub_category}</Text>
        </div>
      )
    },
    {
      title: 'Style No',
      dataIndex: 'style_no',
      key: 'style_no',
      width: 100
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100,
      render: (color) => <Tag color="blue">{color}</Tag>
    },
    {
      title: 'Size Ratios',
      key: 'size_ratios',
      width: 150,
      render: (_, record) => (
        <Text style={{ fontSize: '12px' }}>
          {formatSizeRatios(record.size_ratios)}
        </Text>
      )
    },
    {
      title: 'Size Quantities',
      key: 'size_quantities',
      width: 150,
      render: (_, record) => (
        <Text style={{ fontSize: '12px' }}>
          {formatSizeQuantities(record.size_quantities)}
        </Text>
      )
    },
    {
      title: 'Total Pcs',
      dataIndex: 'total_pcs',
      key: 'total_pcs',
      width: 100,
      render: (pcs) => <Text strong>{pcs}</Text>
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={status === 'planned' ? 'orange' : 'green'}>
          {status.toUpperCase()}
        </Tag>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEditPlan(record)}
            size="small"
          >
            Edit
          </Button>
          <Popconfirm
            title="Are you sure to delete this cutting plan?"
            onConfirm={() => handleDeletePlan(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="link" danger icon={<DeleteOutlined />} size="small">
              Delete
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div style={{ padding: '24px' }}>
      {/* Header */}
      <Card>
        <Row justify="space-between" align="middle" style={{ marginBottom: 24 }}>
          <Col>
            <Title level={2} style={{ margin: 0 }}>Cutting Plans</Title>
            <Text type="secondary">Plan and manage cutting requirements</Text>
          </Col>
        </Row>

        {/* Category Selection and Template Download */}
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={8}>
            <Text strong>Select Category:</Text>
            <Select
              style={{ width: '100%', marginTop: 8 }}
              placeholder="Choose a category"
              value={selectedCategory}
              onChange={handleCategoryChange}
              loading={loading}
            >
              {categories.map(category => (
                <Option key={category.id} value={category.id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </Col>
          <Col span={8}>
            <div style={{ marginTop: 32 }}>
              <Button
                type="primary"
                icon={<DownloadOutlined />}
                onClick={downloadTemplate}
                disabled={!selectedCategory}
              >
                Download Template
              </Button>
            </div>
          </Col>
          <Col span={8}>
            <div style={{ marginTop: 32 }}>
              <Button
                icon={<UploadOutlined />}
                onClick={() => setUploadModalVisible(true)}
              >
                Upload Filled Template
              </Button>
            </div>
          </Col>
        </Row>
      </Card>

      {/* Yet to Cut List */}
      <Card style={{ marginTop: 16 }}>
        <Title level={4}>Yet to Cut List</Title>
        <Table
          columns={columns}
          dataSource={(() => {
            const filteredPlans = cuttingPlans.filter(plan => plan.status === 'Yet to Cut')
            console.log('All cutting plans:', cuttingPlans)
            console.log('Filtered plans for table:', filteredPlans)
            return filteredPlans
          })()}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`
          }}
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* Upload Modal */}
      <Modal
        title="Upload Filled Template"
        open={uploadModalVisible}
        onCancel={() => setUploadModalVisible(false)}
        footer={null}
        width={600}
      >
        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
          <Upload.Dragger {...uploadProps} style={{ border: '2px dashed #d9d9d9' }}>
            <p className="ant-upload-drag-icon">
              <UploadOutlined style={{ fontSize: '48px', color: '#1890ff' }} />
            </p>
            <p className="ant-upload-text">
              Click or drag file to this area to upload
            </p>
            <p className="ant-upload-hint">
              Support for Excel files (.xlsx, .xls). Please upload the filled template with total pieces and required ratios.
            </p>
          </Upload.Dragger>
        </div>
      </Modal>

      {/* Edit Plan Modal */}
      <Modal
        title={`Edit Cutting Plan - ${editingPlan?.ct_number}`}
        open={editModalVisible}
        onCancel={() => {
          setEditModalVisible(false)
          setEditingPlan(null)
          form.resetFields()
        }}
        footer={null}
        width={700}
      >
        {editingPlan && (
          <Form form={form} layout="vertical" onFinish={handleUpdatePlan}>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  label="Total Pieces"
                  name="total_pcs"
                  rules={[{ required: true, message: 'Please enter total pieces' }]}
                >
                  <InputNumber min={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            
            <Divider>Size Ratios</Divider>
            
            <Row gutter={16}>
              {Object.keys(editingPlan.size_ratios || {}).map(size => (
                <Col span={8} key={size}>
                  <Form.Item
                    label={`${size} Ratio`}
                    name={size}
                    rules={[{ required: true, message: `Please enter ${size} ratio` }]}
                  >
                    <InputNumber min={0} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              ))}
            </Row>

            <Row justify="end" style={{ marginTop: 24 }}>
              <Space>
                <Button onClick={() => {
                  setEditModalVisible(false)
                  setEditingPlan(null)
                  form.resetFields()
                }}>
                  Cancel
                </Button>
                <Button type="primary" htmlType="submit">
                  Update Plan
                </Button>
              </Space>
            </Row>
          </Form>
        )}
      </Modal>
    </div>
  )
}
