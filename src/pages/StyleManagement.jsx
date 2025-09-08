import React, { useState, useEffect } from 'react'
import {
  Card,
  Button,
  Form,
  Input,
  Select,
  InputNumber,
  Switch,
  Row,
  Col,
  message,
  Typography,
  Divider,
  Space,
  Modal,
  Table,
  Tag,
  Upload,
} from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  ReloadOutlined,
  UploadOutlined,
  EditOutlined,
  EyeOutlined,
  DeleteOutlined,
} from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { 
  stylesAPI, 
  categoriesAPI, 
  colorsAPI, 
  sizesAPI, 
  suppliersAPI,
  bulkUploadAPI 
} from '../services/masterDataAPI'

const { Title, Text } = Typography
const { TextArea } = Input
const { Option } = Select

const StyleManagement = () => {
  const [form] = Form.useForm()
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingStyle, setEditingStyle] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [subcategories, setSubcategories] = useState([])
  const [showAddCategory, setShowAddCategory] = useState(false)
  const [newCategoryForm] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch all master data
  const { data: categories } = useQuery('categories', () => 
    categoriesAPI.getAll({ active_only: true, parent_only: true })
  )
  
  const { data: colors } = useQuery('colors', () => 
    colorsAPI.getAll({ active_only: true })
  )
  
  const { data: sizes } = useQuery('sizes', () => 
    sizesAPI.getAll({ active_only: true })
  )
  
  const { data: suppliers } = useQuery('suppliers', () => 
    suppliersAPI.getAll({ active_only: true })
  )

  const { data: styles, isLoading } = useQuery('styles', () => 
    stylesAPI.getAll()
  )

  // Create style mutation
  const createStyleMutation = useMutation(stylesAPI.create, {
    onSuccess: () => {
      message.success('Style created successfully')
      form.resetFields()
      queryClient.invalidateQueries(['styles'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create style')
    },
  })

  // Update style mutation
  const updateStyleMutation = useMutation(
    ({ id, data }) => stylesAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Style updated successfully')
        setIsModalVisible(false)
        setEditingStyle(null)
        queryClient.invalidateQueries(['styles'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update style')
      },
    }
  )

  // Create category mutation
  const createCategoryMutation = useMutation(categoriesAPI.create, {
    onSuccess: () => {
      message.success('Category created successfully')
      newCategoryForm.resetFields()
      setShowAddCategory(false)
      queryClient.invalidateQueries(['categories'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create category')
    },
  })

  // Handle category change to fetch subcategories
  const handleCategoryChange = async (categoryId) => {
    setSelectedCategory(categoryId)
    if (categoryId) {
      try {
        const response = await fetch(`http://localhost:8000/api/v1/master-data/categories/${categoryId}/subcategories?active_only=true`)
        const subcats = await response.json()
        setSubcategories(subcats)
      } catch (error) {
        console.error('Failed to fetch subcategories:', error)
      }
    } else {
      setSubcategories([])
    }
  }

  // Handle form submission
  const handleSubmit = (values) => {
    if (editingStyle) {
      updateStyleMutation.mutate({ id: editingStyle.id, data: values })
    } else {
      createStyleMutation.mutate(values)
    }
  }

  // Handle new category creation
  const handleCreateCategory = (values) => {
    createCategoryMutation.mutate(values)
  }

  // Handle edit
  const handleEdit = (style) => {
    setEditingStyle(style)
    setIsModalVisible(true)
    form.setFieldsValue(style)
    if (style.category_id) {
      handleCategoryChange(style.category_id)
    }
  }

  // Reset form
  const handleReset = () => {
    form.resetFields()
    setSelectedCategory(null)
    setSubcategories([])
    setEditingStyle(null)
  }

  const columns = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 100,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      render: (category, record) => (
        <div>
          <Text>{category?.name}</Text>
          {record.subcategory && (
            <div>
              <Text type="secondary" style={{ fontSize: '12px' }}>
                → {record.subcategory.name}
              </Text>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Price',
      dataIndex: 'base_price',
      key: 'base_price',
      width: 100,
      render: (price) => price ? `₹${price}` : 'N/A',
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 100,
      render: (is_active) => (
        <Tag color={is_active ? 'green' : 'red'}>
          {is_active ? 'Active' : 'Inactive'}
        </Tag>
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
            onClick={() => handleEdit(record)}
          />
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <Title level={2}>Style Management</Title>
        <p>Create and manage styles with comprehensive details in one place</p>
      </div>

      <Row gutter={[16, 16]}>
        {/* Style Creation/Edit Form */}
        <Col xs={24} lg={14}>
          <Card 
            title={editingStyle ? "Edit Style" : "Create New Style"}
            extra={
              <Space>
                <Button onClick={handleReset} icon={<ReloadOutlined />}>
                  Reset
                </Button>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  onClick={() => form.submit()}
                  loading={createStyleMutation.isLoading || updateStyleMutation.isLoading}
                >
                  {editingStyle ? "Update" : "Save"}
                </Button>
              </Space>
            }
          >
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              initialValues={{
                is_active: true,
                season: 'All Season',
                target_audience: 'Women',
              }}
            >
              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Style Code"
                    name="code"
                    rules={[
                      { required: true, message: 'Please enter style code' },
                      { max: 50, message: 'Code must be less than 50 characters' },
                    ]}
                  >
                    <Input placeholder="e.g., ST001" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Style Name"
                    name="name"
                    rules={[
                      { required: true, message: 'Please enter style name' },
                      { max: 100, message: 'Name must be less than 100 characters' },
                    ]}
                  >
                    <Input placeholder="e.g., Floral Night Set" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Category"
                    name="category_id"
                    rules={[{ required: true, message: 'Please select category' }]}
                  >
                    <Select
                      placeholder="Select category"
                      onChange={handleCategoryChange}
                      dropdownRender={(menu) => (
                        <>
                          {menu}
                          <Divider style={{ margin: '8px 0' }} />
                          <Space style={{ padding: '0 8px 4px' }}>
                            <Button
                              type="text"
                              icon={<PlusOutlined />}
                              onClick={() => setShowAddCategory(true)}
                            >
                              Add new category
                            </Button>
                          </Space>
                        </>
                      )}
                    >
                      {categories?.map((cat) => (
                        <Option key={cat.id} value={cat.id}>
                          {cat.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Subcategory"
                    name="subcategory_id"
                  >
                    <Select
                      placeholder="Select subcategory (if available)"
                      disabled={!selectedCategory || subcategories.length === 0}
                    >
                      {subcategories.map((subcat) => (
                        <Option key={subcat.id} value={subcat.id}>
                          {subcat.name}
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col xs={24} sm={12}>
                  <Form.Item
                    label="Base Price (₹)"
                    name="base_price"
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
                    label="Season"
                    name="season"
                  >
                    <Select>
                      <Option value="Summer">Summer</Option>
                      <Option value="Winter">Winter</Option>
                      <Option value="All Season">All Season</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item
                label="Target Audience"
                name="target_audience"
              >
                <Select>
                  <Option value="Women">Women</Option>
                  <Option value="Men">Men</Option>
                  <Option value="Kids">Kids</Option>
                  <Option value="Maternity">Maternity</Option>
                </Select>
              </Form.Item>

              <Form.Item
                label="Description"
                name="description"
              >
                <TextArea
                  rows={3}
                  placeholder="Style description and features"
                />
              </Form.Item>

              <Form.Item
                label="Fabric Details"
                name="fabric_details"
              >
                <TextArea
                  rows={2}
                  placeholder="Fabric type, composition, weight, etc."
                />
              </Form.Item>

              <Form.Item
                label="Color Details"
                name="color_details"
              >
                <TextArea
                  rows={2}
                  placeholder="Available colors, combinations, patterns"
                />
              </Form.Item>

              <Form.Item
                label="Size Details"
                name="size_details"
              >
                <TextArea
                  rows={2}
                  placeholder="Size range, measurements, fit details"
                />
              </Form.Item>

              <Form.Item
                label="Care Instructions"
                name="care_instructions"
              >
                <TextArea
                  rows={2}
                  placeholder="Washing, drying, ironing instructions"
                />
              </Form.Item>

              <Form.Item
                label="Active"
                name="is_active"
                valuePropName="checked"
              >
                <Switch />
              </Form.Item>
            </Form>
          </Card>
        </Col>

        {/* Quick Actions Panel */}
        <Col xs={24} lg={10}>
          <Card title="Quick Actions" style={{ marginBottom: 16 }}>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                block
                onClick={() => setShowAddCategory(true)}
              >
                Add New Category
              </Button>
              <Upload
                accept=".xlsx,.xls"
                showUploadList={false}
                beforeUpload={(file) => {
                  // Handle bulk upload
                  message.info('Bulk upload functionality will be implemented')
                  return false
                }}
              >
                <Button icon={<UploadOutlined />} block>
                  Bulk Upload Styles
                </Button>
              </Upload>
            </Space>
          </Card>

          {/* Master Data Summary */}
          <Card title="Master Data Summary">
            <Row gutter={[8, 8]}>
              <Col span={12}>
                <div style={{ textAlign: 'center', padding: '8px' }}>
                  <Title level={4} style={{ margin: 0, color: '#1890ff' }}>
                    {categories?.length || 0}
                  </Title>
                  <Text type="secondary">Categories</Text>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ textAlign: 'center', padding: '8px' }}>
                  <Title level={4} style={{ margin: 0, color: '#52c41a' }}>
                    {colors?.length || 0}
                  </Title>
                  <Text type="secondary">Colors</Text>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ textAlign: 'center', padding: '8px' }}>
                  <Title level={4} style={{ margin: 0, color: '#faad14' }}>
                    {sizes?.length || 0}
                  </Title>
                  <Text type="secondary">Sizes</Text>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ textAlign: 'center', padding: '8px' }}>
                  <Title level={4} style={{ margin: 0, color: '#f5222d' }}>
                    {suppliers?.length || 0}
                  </Title>
                  <Text type="secondary">Suppliers</Text>
                </div>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>

      {/* Styles List */}
      <Card title="All Styles" style={{ marginTop: 16 }}>
        <Table
          columns={columns}
          dataSource={styles || []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            total: styles?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} styles`,
          }}
        />
      </Card>

      {/* Add Category Modal */}
      <Modal
        title="Add New Category"
        open={showAddCategory}
        onCancel={() => {
          setShowAddCategory(false)
          newCategoryForm.resetFields()
        }}
        footer={null}
      >
        <Form
          form={newCategoryForm}
          layout="vertical"
          onFinish={handleCreateCategory}
          initialValues={{ is_active: true, has_subcategories: false }}
        >
          <Form.Item
            label="Category Code"
            name="code"
            rules={[
              { required: true, message: 'Please enter category code' },
              { max: 20, message: 'Code must be less than 20 characters' },
            ]}
          >
            <Input placeholder="e.g., CAT001" />
          </Form.Item>

          <Form.Item
            label="Category Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter category name' },
              { max: 100, message: 'Name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Evening Wear" />
          </Form.Item>

          <Form.Item
            label="Description"
            name="description"
          >
            <TextArea rows={3} placeholder="Category description" />
          </Form.Item>

          <Form.Item
            label="Has Subcategories"
            name="has_subcategories"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item
            label="Active"
            name="is_active"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setShowAddCategory(false)}>Cancel</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={createCategoryMutation.isLoading}
              >
                Create Category
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default StyleManagement
