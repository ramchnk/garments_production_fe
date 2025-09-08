import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Button,
  Form,
  Input,
  Select,
  InputNumber,
  Space,
  message,
  Typography,
  Row,
  Col,
  Modal,
  Upload,
  Tag,
  Popconfirm,
  Divider,
} from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  DownloadOutlined,
  UploadOutlined,
  EditOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { categoriesAPI, productDetailsAPI } from '../services/masterDataAPI'

const { Title, Text } = Typography
const { TextArea } = Input
const { Option } = Select

const ProductDetails = () => {
  const [form] = Form.useForm()
  const [categoryForm] = Form.useForm()
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [selectedCategoryForCombo, setSelectedCategoryForCombo] = useState(null)
  const [isComboSelected, setIsComboSelected] = useState(false)
  const [colorComboForm] = Form.useForm()
  const [isColorComboModalVisible, setIsColorComboModalVisible] = useState(false)
  const [editingColorCombo, setEditingColorCombo] = useState(null)
  const queryClient = useQueryClient()

  // Predefined categories
  const [predefinedCategories, setPredefinedCategories] = useState([
    { id: 1, name: 'Night Sets', is_combo: true, sub_categories: ['Top', 'Bottom'] },
    { id: 2, name: 'Maternity Night Sets', is_combo: true, sub_categories: ['Top', 'Bottom'] },
    { id: 3, name: 'Long Top', is_combo: false, sub_categories: [] },
    { id: 4, name: 'Maternity Leggings', is_combo: false, sub_categories: [] },
    { id: 5, name: 'Cycling Shorts', is_combo: false, sub_categories: [] },
    { id: 6, name: 'Hoodies', is_combo: false, sub_categories: [] },
  ])

  // Fetch categories
  const { data: categories } = useQuery('simple-categories', () => 
    categoriesAPI.getAll()
  )

  // Fetch product details
  const { data: products, isLoading } = useQuery('simplified-product-details', () => 
    productDetailsAPI.getAll()
  )

  // Create product mutation
  const createProductMutation = useMutation(productDetailsAPI.create, {
    onSuccess: () => {
      message.success('Product details created successfully')
      form.resetFields()
      queryClient.invalidateQueries(['simplified-product-details'])
      setIsModalVisible(false)
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create product')
    },
  })

  // Update product mutation
  const updateProductMutation = useMutation(
    ({ id, data }) => productDetailsAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Product details updated successfully')
        setIsModalVisible(false)
        setEditingProduct(null)
        queryClient.invalidateQueries(['simplified-product-details'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update product')
      },
    }
  )

  // Delete product mutation
  const deleteProductMutation = useMutation(productDetailsAPI.delete, {
    onSuccess: () => {
      message.success('Product details deleted successfully')
      queryClient.invalidateQueries(['simplified-product-details'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete product')
    },
  })

  // Create category mutation
  const createCategoryMutation = useMutation(categoriesAPI.create, {
    onSuccess: () => {
      message.success('Category created successfully')
      categoryForm.resetFields()
      queryClient.invalidateQueries(['simple-categories'])
      setShowAddCategory(false)
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create category')
    },
  })

  // Color combination data with localStorage persistence
  const [colorCombinations, setColorCombinations] = useState(() => {
    const saved = localStorage.getItem('colorCombinations')
    return saved ? JSON.parse(saved) : []
  })

  // Persist color combinations to localStorage
  useEffect(() => {
    localStorage.setItem('colorCombinations', JSON.stringify(colorCombinations))
  }, [colorCombinations])

  // Helper functions to get dropdown options
  const getUniqueStyleNumbers = () => {
    if (!products) return []
    const baseStyleNumbers = products.map(product => {
      // Remove suffixes (-T, -B) to get base style numbers
      return product.style_no.replace(/-[TB]$/, '')
    })
    return [...new Set(baseStyleNumbers)]
  }

  const getUniqueColors = () => {
    if (!products) return []
    const allColors = products.flatMap(product => {
      if (product.colors) {
        return product.colors.split(',').map(color => color.trim())
      }
      return []
    })
    return [...new Set(allColors)].filter(color => color.length > 0)
  }

  // Color combination handlers
  const handleAddColorCombo = () => {
    setEditingColorCombo(null)
    colorComboForm.resetFields()
    setIsColorComboModalVisible(true)
  }

  const handleEditColorCombo = (combo) => {
    setEditingColorCombo(combo)
    colorComboForm.setFieldsValue({
      style_no: combo.style_no,
      combinations: combo.combinations
    })
    setIsColorComboModalVisible(true)
  }

  const handleColorComboSubmit = (values) => {
    if (editingColorCombo) {
      // Update existing combo
      setColorCombinations(prev => 
        prev.map(combo => 
          combo.id === editingColorCombo.id 
            ? { ...combo, ...values }
            : combo
        )
      )
      message.success('Color combination updated successfully')
    } else {
      // Add new combo
      const newCombo = {
        id: Date.now(),
        ...values
      }
      setColorCombinations(prev => [...prev, newCombo])
      message.success('Color combination added successfully')
    }
    setIsColorComboModalVisible(false)
    colorComboForm.resetFields()
  }

  const handleDeleteColorCombo = (comboId) => {
    setColorCombinations(prev => prev.filter(combo => combo.id !== comboId))
    message.success('Color combination deleted successfully')
  }

  // Handle category change - simplified (no subcategories)
  const handleCategoryChange = (categoryName) => {
    // Just store the category name, no need for subcategories
    form.setFieldsValue({ category_name: categoryName })
  }

  // Handle form submission
  const handleSubmit = (values) => {
    // Create a copy to avoid mutating the original form values
    const processedValues = { ...values }
    
    // For combo categories, append suffix to style number
    const selectedCategory = predefinedCategories?.find(cat => cat.name === values.category_name)
    if (selectedCategory?.is_combo && values.sub_category) {
      const suffix = values.sub_category === 'Top' ? '-T' : 
                     values.sub_category === 'Bottom' ? '-B' : 
                     `-${values.sub_category.charAt(0).toUpperCase()}`
      processedValues.style_no = values.style_no + suffix
      
      console.log('Original style_no:', values.style_no)
      console.log('Processed style_no:', processedValues.style_no)
      console.log('Sub category:', values.sub_category)
      console.log('Selected category:', selectedCategory)
    }

    if (editingProduct) {
      updateProductMutation.mutate({ id: editingProduct.id, data: processedValues })
    } else {
      createProductMutation.mutate(processedValues)
    }
  }

  // Handle edit
  const handleEdit = (product) => {
    setEditingProduct(product)
    setIsModalVisible(true)
    
    // Find the selected category for combo logic
    const selectedCategory = predefinedCategories.find(cat => cat.name === product.category_name)
    setSelectedCategoryForCombo(selectedCategory)
    
    // Remove suffix from style number for display in form
    let displayStyleNo = product.style_no
    if (product.sub_category && (displayStyleNo.endsWith('-T') || displayStyleNo.endsWith('-B'))) {
      displayStyleNo = displayStyleNo.slice(0, -2)
    }
    
    // Set form values for simplified structure
    form.setFieldsValue({
      category_name: product.category_name,
      sub_category: product.sub_category,
      style_no: displayStyleNo,
      colors: product.colors,
      sizes: product.sizes,
  cut_parts: product.cut_parts,
      cut_cost: product.cut_cost,
      fusing_cost: product.fusing_cost,
      print_cost: product.print_cost,
      stitch_cost: product.stitch_cost,
      ironing_cost: product.ironing_cost,
    })
  }

  // Handle reset
  const handleReset = () => {
    form.resetFields()
    setEditingProduct(null)
    setSelectedCategoryForCombo(null)
    // Set default values for new product
    if (!editingProduct) {
      form.setFieldsValue({
        fusing_cost: 1.25,
        print_cost: 8.00,
  sizes: "S, M, L, XL, 2XL, 3XL",
  cut_parts: "Front, Back, Sleeve"
      })
    }
  }

  // Handle category form submission
  const handleCategorySubmit = (values) => {
    if (editingCategory) {
      // Update existing category
      setPredefinedCategories(prev => 
        prev.map(cat => 
          cat.id === editingCategory.id 
            ? { 
                ...cat, 
                name: values.name, 
                is_combo: values.is_combo || false,
                sub_categories: values.is_combo ? values.sub_categories || [] : []
              }
            : cat
        )
      )
      message.success('Category updated successfully')
    } else {
      // Add new category
      const newCategory = {
        id: Date.now(),
        name: values.name,
        is_combo: values.is_combo || false,
        sub_categories: values.is_combo ? values.sub_categories || [] : []
      }
      setPredefinedCategories(prev => [...prev, newCategory])
      message.success('Category added successfully')
    }
    
    categoryForm.resetFields()
    setShowAddCategory(false)
    setEditingCategory(null)
    setIsComboSelected(false)
  }

  // Handle edit category
  const handleEditCategory = (category) => {
    setEditingCategory(category)
    setShowAddCategory(true)
    setIsComboSelected(category.is_combo)
    categoryForm.setFieldsValue({
      name: category.name,
      is_combo: category.is_combo,
      sub_categories: category.sub_categories
    })
  }

  // Handle delete category
  const handleDeleteCategory = (categoryId) => {
    setPredefinedCategories(prev => prev.filter(cat => cat.id !== categoryId))
    message.success('Category deleted successfully')
  }

  // Download template - updated with sub category option
  const handleDownloadTemplate = () => {
  const csvContent = `Category,Sub Category,Style No,Colors,Sizes,Cut Parts,Cut Cost,Fusing Cost,Print Cost,Stitch Cost,Ironing Cost`
    
    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'product_details_template.csv'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const columns = [
    {
      title: 'Category/Sub Category',
      dataIndex: 'category_name',
      key: 'category_name',
      width: 180,
      render: (category_name, record) => (
        <div>
          <Text strong>{category_name}</Text>
          {record.sub_category && (
            <div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                → {record.sub_category}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Style No',
      dataIndex: 'style_no',
      key: 'style_no',
      width: 120,
      render: (style_no, record) => {
        // If has sub_category, modify style number
        if (record.sub_category) {
          const suffix = record.sub_category.toLowerCase() === 'top' ? '-T' : 
                        record.sub_category.toLowerCase() === 'bottom' ? '-B' : 
                        `-${record.sub_category.charAt(0).toUpperCase()}`
          
          // Check if suffix already exists to avoid duplication
          if (!style_no.endsWith(suffix)) {
            return `${style_no}${suffix}`
          }
        }
        return style_no
      },
    },
    {
      title: 'Colors',
      dataIndex: 'colors',
      key: 'colors',
      width: 150,
      render: (colors) => (
        <div style={{ maxWidth: 150, wordWrap: 'break-word' }}>
          {colors && colors.split(',').map((color, index) => (
            <Tag key={index} size="small" style={{ marginBottom: 2 }}>
              {color.trim()}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Sizes',
      dataIndex: 'sizes',
      key: 'sizes',
      width: 120,
      render: (sizes) => (
        <div style={{ maxWidth: 120, wordWrap: 'break-word' }}>
          {sizes && sizes.split(',').map((size, index) => (
            <Tag key={index} size="small" color="blue" style={{ marginBottom: 2 }}>
              {size.trim()}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Cut Parts',
      dataIndex: 'cut_parts',
      key: 'cut_parts',
      width: 160,
      render: (parts) => (
        <div style={{ maxWidth: 160, wordWrap: 'break-word' }}>
          {parts && parts.split(',').map((p, index) => (
            <Tag key={index} size="small" color="purple" style={{ marginBottom: 2 }}>
              {p.trim()}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: 'Cut Cost',
      dataIndex: 'cut_cost',
      key: 'cut_cost',
      width: 80,
      render: (cost) => cost ? `₹${cost}` : '-',
    },
    {
      title: 'Fusing Cost',
      dataIndex: 'fusing_cost',
      key: 'fusing_cost',
      width: 90,
      render: (cost) => `₹${cost}`,
    },
    {
      title: 'Print Cost',
      dataIndex: 'print_cost',
      key: 'print_cost',
      width: 80,
      render: (cost) => `₹${cost}`,
    },
    {
      title: 'Stitch Cost',
      dataIndex: 'stitch_cost',
      key: 'stitch_cost',
      width: 90,
      render: (cost) => cost ? `₹${cost}` : '-',
    },
    {
      title: 'Iron Cost',
      dataIndex: 'ironing_cost',
      key: 'ironing_cost',
      width: 80,
      render: (cost) => cost ? `₹${cost}` : '-',
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          />
          <Popconfirm
            title="Are you sure you want to delete this product?"
            onConfirm={() => deleteProductMutation.mutate(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Product Details</Title>
            <p>Manage product details with category → style no → colors → sizes structure</p>
          </div>
          <Space>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleDownloadTemplate}
            >
              Download Template
            </Button>
            <Upload
              accept=".csv,.xlsx"
              showUploadList={false}
              beforeUpload={(file) => {
                message.info('Bulk upload functionality will be implemented')
                return false
              }}
            >
              <Button icon={<UploadOutlined />}>
                Bulk Upload
              </Button>
            </Upload>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={() => {
                setIsModalVisible(true)
                // Set default values for new product
                form.setFieldsValue({
                  fusing_cost: 1.25,
                  print_cost: 8.00,
                  sizes: "S, M, L, XL, 2XL, 3XL"
                })
              }}
            >
              Add Product
            </Button>
          </Space>
        </div>
      </div>

      {/* Category Management Table */}
      <Card 
        title="Category Management" 
        className="page-content" 
        style={{ marginBottom: 16 }}
        extra={
          <Button 
            type="primary" 
            icon={<PlusOutlined />} 
            onClick={() => setShowAddCategory(true)}
            size="small"
          >
            Add Category
          </Button>
        }
      >
        <Table
          dataSource={predefinedCategories}
          pagination={false}
          size="small"
          rowKey="id"
          columns={[
            {
              title: 'Category Name',
              dataIndex: 'name',
              key: 'name',
              width: '30%',
            },
            {
              title: 'Combo',
              dataIndex: 'is_combo',
              key: 'is_combo',
              width: '15%',
              render: (is_combo) => (
                <Tag color={is_combo ? 'green' : 'default'}>
                  {is_combo ? 'Yes' : 'No'}
                </Tag>
              ),
            },
            {
              title: 'Sub Categories',
              dataIndex: 'sub_categories',
              key: 'sub_categories',
              width: '35%',
              render: (sub_categories) => (
                <div>
                  {sub_categories && sub_categories.length > 0 ? (
                    sub_categories.map((subCat, index) => (
                      <Tag key={index} size="small" color="blue">
                        {subCat}
                      </Tag>
                    ))
                  ) : (
                    <Text type="secondary">-</Text>
                  )}
                </div>
              ),
            },
            {
              title: 'Actions',
              key: 'actions',
              width: '20%',
              render: (_, record) => (
                <Space>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEditCategory(record)}
                    size="small"
                  />
                  <Popconfirm
                    title="Are you sure you want to delete this category?"
                    onConfirm={() => handleDeleteCategory(record.id)}
                    okText="Yes"
                    cancelText="No"
                  >
                    <Button 
                      type="text" 
                      danger 
                      icon={<DeleteOutlined />} 
                      size="small"
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={products || []}
          rowKey="id"
          loading={isLoading}
          scroll={{ x: 1200 }}
          pagination={{
            total: products?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} products`,
          }}
        />
      </Card>

      {/* Color Combinations Table */}
      <Card 
        className="page-content" 
        style={{ marginTop: 16 }}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Title level={4} style={{ margin: 0 }}>Color Combinations (Combo Categories)</Title>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleAddColorCombo}
              size="small"
            >
              Add Color Combination
            </Button>
          </div>
        }
      >
        <Table
          dataSource={colorCombinations}
          rowKey="id"
          pagination={false}
          expandable={{
            expandedRowRender: (record) => (
              <Table
                dataSource={record.combinations.map((combo, index) => ({ ...combo, key: index }))}
                columns={[
                  {
                    title: 'Top Color',
                    dataIndex: 'top_color',
                    key: 'top_color',
                    render: (color) => (
                      <Tag color="blue">{color}</Tag>
                    ),
                  },
                  {
                    title: 'Bottom Color',
                    dataIndex: 'bottom_color',
                    key: 'bottom_color',
                    render: (color) => (
                      <Tag color="green">{color}</Tag>
                    ),
                  },
                ]}
                pagination={false}
                size="small"
              />
            ),
            rowExpandable: (record) => record.combinations?.length > 0,
          }}
          columns={[
            {
              title: 'Style No',
              dataIndex: 'style_no',
              key: 'style_no',
              width: 150,
              render: (style_no) => <Text strong>{style_no}</Text>,
            },
            {
              title: 'Combinations Count',
              key: 'combinations_count',
              width: 150,
              render: (_, record) => (
                <Text>{record.combinations?.length || 0} combinations</Text>
              ),
            },
            {
              title: 'Preview',
              key: 'preview',
              render: (_, record) => (
                <div>
                  {record.combinations?.slice(0, 2).map((combo, index) => (
                    <div key={index} style={{ marginBottom: 4 }}>
                      <Tag size="small" color="blue">{combo.top_color}</Tag>
                      <Text type="secondary">/TOP</Text>
                      <span style={{ margin: '0 8px' }}>→</span>
                      <Tag size="small" color="green">{combo.bottom_color}</Tag>
                      <Text type="secondary">/BOTTOM</Text>
                    </div>
                  ))}
                  {record.combinations?.length > 2 && (
                    <Text type="secondary">+{record.combinations.length - 2} more...</Text>
                  )}
                </div>
              ),
            },
            {
              title: 'Actions',
              key: 'actions',
              width: 120,
              render: (_, record) => (
                <Space>
                  <Button
                    type="text"
                    icon={<EditOutlined />}
                    onClick={() => handleEditColorCombo(record)}
                    size="small"
                  />
                  <Popconfirm
                    title="Are you sure you want to delete this color combination?"
                    onConfirm={() => handleDeleteColorCombo(record.id)}
                    okText="Yes"
                    cancelText="No"
                  >
                    <Button 
                      type="text" 
                      danger 
                      icon={<DeleteOutlined />} 
                      size="small"
                    />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Add Category Modal */}
      <Modal
        title={editingCategory ? 'Edit Category' : 'Add New Category'}
        open={showAddCategory}
        onCancel={() => {
          setShowAddCategory(false)
          setEditingCategory(null)
          setIsComboSelected(false)
          categoryForm.resetFields()
        }}
        footer={null}
        width={600}
      >
        <Form
          form={categoryForm}
          layout="vertical"
          onFinish={handleCategorySubmit}
        >
          <Form.Item
            label="Category Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter category name' },
              { max: 100, message: 'Category name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Night Sets, T-Shirts" />
          </Form.Item>

          <Form.Item
            name="is_combo"
            valuePropName="checked"
          >
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <input
                type="checkbox"
                onChange={(e) => {
                  setIsComboSelected(e.target.checked)
                  categoryForm.setFieldsValue({ is_combo: e.target.checked })
                  if (!e.target.checked) {
                    categoryForm.setFieldsValue({ sub_categories: [] })
                  }
                }}
                checked={isComboSelected}
              />
              <span style={{ marginLeft: 8 }}>
                <Text>Combo Category</Text>
                <div style={{ fontSize: '12px', color: '#666' }}>
                  Check if this category has multiple product types (e.g., Night Set = Top + Bottom)
                </div>
              </span>
            </div>
          </Form.Item>

          {isComboSelected && (
            <Form.Item
              label="Sub Categories"
              name="sub_categories"
              help="Enter the sub categories for this combo (e.g., Top, Bottom for Night Sets)"
              rules={[
                { required: isComboSelected, message: 'Please enter sub categories for combo' }
              ]}
            >
              <Select
                mode="tags"
                placeholder="Enter sub categories (e.g., Top, Bottom)"
                style={{ width: '100%' }}
              >
                <Option value="Top">Top</Option>
                <Option value="Bottom">Bottom</Option>
                <Option value="Dress">Dress</Option>
                <Option value="Shirt">Shirt</Option>
                <Option value="Pant">Pant</Option>
              </Select>
            </Form.Item>
          )}

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => {
                setShowAddCategory(false)
                setEditingCategory(null)
                setIsComboSelected(false)
                categoryForm.resetFields()
              }}>
                Cancel
              </Button>
              <Button 
                type="primary" 
                htmlType="submit" 
                icon={<SaveOutlined />}
              >
                {editingCategory ? 'Update' : 'Add'} Category
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Add/Edit Product Modal */}
      <Modal
        title={editingProduct ? 'Edit Product Details' : 'Add Product Details'}
        open={isModalVisible}
        onCancel={() => {
          setIsModalVisible(false)
          setEditingProduct(null)
          handleReset()
        }}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            fusing_cost: 1.25,
            print_cost: 8.00,
            sizes: "S, M, L, XL, 2XL, 3XL", // Default sizes
            cut_parts: "Front, Back, Sleeve", // Default cut parts
          }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Category"
                name="category_name"
                rules={[{ required: true, message: 'Please select category' }]}
              >
                <Select
                  placeholder="Select category"
                  showSearch
                  allowClear
                  onChange={(categoryName) => {
                    const selectedCategory = predefinedCategories.find(cat => cat.name === categoryName)
                    setSelectedCategoryForCombo(selectedCategory)
                    form.setFieldsValue({ sub_category: undefined })
                  }}
                  filterOption={(input, option) =>
                    option.children.toLowerCase().includes(input.toLowerCase())
                  }
                >
                  {predefinedCategories.map((cat) => (
                    <Option key={cat.name} value={cat.name}>
                      {cat.name}
                      {cat.is_combo && <Tag size="small" color="green" style={{ marginLeft: 8 }}>Combo</Tag>}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Sub Category"
                name="sub_category"
                help={selectedCategoryForCombo?.is_combo ? "Select sub category for combo" : "Leave empty for non-combo categories"}
              >
                <Select
                  placeholder="Select sub category (if combo)"
                  allowClear
                  disabled={!selectedCategoryForCombo?.is_combo}
                >
                  {selectedCategoryForCombo?.sub_categories?.map((subCat) => (
                    <Option key={subCat} value={subCat}>
                      {subCat}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Style No"
            name="style_no"
            help="For combo categories, -T (Top) or -B (Bottom) will be added automatically"
            rules={[
              { required: true, message: 'Please enter style number' },
              { max: 50, message: 'Style number must be less than 50 characters' },
            ]}
          >
            <Input placeholder="e.g., A748 (will become A748-T or A748-B for combos)" />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Colors (comma separated)"
                name="colors"
                help="Enter colors separated by commas (e.g., Red, Blue, Green)"
              >
                <TextArea 
                  rows={2} 
                  placeholder="Red, Blue, Green, Black, White" 
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Sizes (comma separated)"
                name="sizes"
                help="Default sizes: S, M, L, XL, 2XL, 3XL (you can edit as needed)"
              >
                <TextArea 
                  rows={2} 
                  placeholder="S, M, L, XL, 2XL, 3XL" 
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Cut Parts (comma separated)"
            name="cut_parts"
            help="Enter parts like Front, Back, Sleeve; leave empty if not applicable"
          >
            <TextArea 
              rows={2} 
              placeholder="Front, Back, Sleeve"
            />
          </Form.Item>

          <Divider>Cost Details</Divider>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Cut Cost (₹)"
                name="cut_cost"
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Fusing Cost (₹)"
                name="fusing_cost"
                help="Default: ₹1.25"
                rules={[{ required: true, message: 'Please enter fusing cost' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="1.25"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Print Cost (₹)"
                name="print_cost"
                help="Default: ₹8.00"
                rules={[{ required: true, message: 'Please enter print cost' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="8.00"
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                label="Stitch Cost (₹)"
                name="stitch_cost"
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  precision={2}
                  placeholder="0.00"
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            label="Ironing Cost (₹)"
            name="ironing_cost"
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              precision={2}
              placeholder="0.00"
            />
          </Form.Item>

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
                loading={createProductMutation.isLoading || updateProductMutation.isLoading}
              >
                {editingProduct ? 'Update' : 'Save'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Add/Edit Color Combination Modal */}
      <Modal
        title={editingColorCombo ? 'Edit Color Combination' : 'Add Color Combination'}
        open={isColorComboModalVisible}
        onCancel={() => {
          setIsColorComboModalVisible(false)
          setEditingColorCombo(null)
          colorComboForm.resetFields()
        }}
        footer={null}
        width={700}
      >
        <Form
          form={colorComboForm}
          layout="vertical"
          onFinish={handleColorComboSubmit}
        >
          <Form.Item
            label="Style No"
            name="style_no"
            rules={[{ required: true, message: 'Please select style number' }]}
          >
            <Select
              placeholder="Select or enter style number"
              showSearch
              allowClear
              filterOption={(input, option) =>
                option.children.toLowerCase().includes(input.toLowerCase())
              }
            >
              {getUniqueStyleNumbers().map((styleNo) => (
                <Option key={styleNo} value={styleNo}>
                  {styleNo}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.List name="combinations">
            {(fields, { add, remove }) => (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <Text strong>Color Combinations:</Text>
                  <Button
                    type="dashed"
                    onClick={() => add()}
                    icon={<PlusOutlined />}
                  >
                    Add Combination
                  </Button>
                </div>
                {fields.map(({ key, name, ...restField }) => (
                  <Card key={key} size="small" style={{ marginBottom: 16 }}>
                    <Row gutter={16} align="middle">
                      <Col xs={24} sm={10}>
                        <Form.Item
                          {...restField}
                          name={[name, 'top_color']}
                          label="Top Color"
                          rules={[{ required: true, message: 'Please select top color' }]}
                        >
                          <Select
                            placeholder="Select or enter top color"
                            showSearch
                            allowClear
                            filterOption={(input, option) =>
                              option.children.toLowerCase().includes(input.toLowerCase())
                            }
                          >
                            {getUniqueColors().map((color) => (
                              <Option key={color} value={color}>
                                {color}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={10}>
                        <Form.Item
                          {...restField}
                          name={[name, 'bottom_color']}
                          label="Bottom Color"
                          rules={[{ required: true, message: 'Please select bottom color' }]}
                        >
                          <Select
                            placeholder="Select or enter bottom color"
                            showSearch
                            allowClear
                            filterOption={(input, option) =>
                              option.children.toLowerCase().includes(input.toLowerCase())
                            }
                          >
                            {getUniqueColors().map((color) => (
                              <Option key={color} value={color}>
                                {color}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={4}>
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => remove(name)}
                          style={{ marginTop: 30 }}
                        >
                          Remove
                        </Button>
                      </Col>
                    </Row>
                  </Card>
                ))}
                {fields.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '20px 0', color: '#999' }}>
                    <Text>No color combinations added. Click "Add Combination" to start.</Text>
                  </div>
                )}
              </>
            )}
          </Form.List>

          <Form.Item style={{ textAlign: 'right', marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button 
                onClick={() => {
                  setIsColorComboModalVisible(false)
                  colorComboForm.resetFields()
                }}
              >
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
              >
                {editingColorCombo ? 'Update' : 'Save'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default ProductDetails
