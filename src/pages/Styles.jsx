import React, { useState } from 'react'
import {
  Card,
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  InputNumber,
  message,
  Popconfirm,
  Tag,
  Typography,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { stylesAPI, categoriesAPI } from '../services/masterDataAPI'

const { Title } = Typography
const { TextArea } = Input
const { Option } = Select

const Styles = () => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingStyle, setEditingStyle] = useState(null)
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch styles
  const { data: styles, isLoading } = useQuery(
    ['styles', { category_id: selectedCategory }],
    () => stylesAPI.getAll({ 
      category_id: selectedCategory 
    }),
    {
      onError: (error) => {
        message.error('Failed to fetch styles')
        console.error('Styles fetch error:', error)
      },
    }
  )

  // Fetch categories for dropdown
  const { data: categories } = useQuery(
    ['categories', 'active'],
    () => categoriesAPI.getAll({ active_only: true })
  )

  // Create style mutation
  const createMutation = useMutation(stylesAPI.create, {
    onSuccess: () => {
      message.success('Style created successfully')
      setIsModalVisible(false)
      form.resetFields()
      queryClient.invalidateQueries(['styles'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create style')
    },
  })

  // Update style mutation
  const updateMutation = useMutation(
    ({ id, data }) => stylesAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Style updated successfully')
        setIsModalVisible(false)
        setEditingStyle(null)
        form.resetFields()
        queryClient.invalidateQueries(['styles'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update style')
      },
    }
  )

  // Delete style mutation
  const deleteMutation = useMutation(stylesAPI.delete, {
    onSuccess: () => {
      message.success('Style deleted successfully')
      queryClient.invalidateQueries(['styles'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete style')
    },
  })

  const columns = [
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      width: 120,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: 'Category',
      dataIndex: ['category', 'name'],
      key: 'category',
      width: 120,
    },
    {
      title: 'Base Price',
      dataIndex: 'base_price',
      key: 'base_price',
      width: 100,
      render: (price) => price ? `$${price}` : '-',
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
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
          <Popconfirm
            title="Are you sure you want to delete this style?"
            onConfirm={() => deleteMutation.mutate(record.id)}
            okText="Yes"
            cancelText="No"
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const handleAdd = () => {
    setEditingStyle(null)
    setIsModalVisible(true)
    form.resetFields()
  }

  const handleEdit = (style) => {
    setEditingStyle(style)
    setIsModalVisible(true)
    form.setFieldsValue({
      ...style,
      category_id: style.category?.id,
    })
  }

  const handleSubmit = (values) => {
    if (editingStyle) {
      updateMutation.mutate({ id: editingStyle.id, data: values })
    } else {
      createMutation.mutate(values)
    }
  }

  const handleCancel = () => {
    setIsModalVisible(false)
    setEditingStyle(null)
    form.resetFields()
  }

  const handleCategoryFilter = (categoryId) => {
    setSelectedCategory(categoryId)
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Styles</Title>
            <p>Manage product styles organized by categories</p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Style
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <div style={{ marginBottom: 16 }}>
          <Space>
            <span>Filter by Category:</span>
            <Select
              style={{ width: 200 }}
              placeholder="Select category"
              allowClear
              onChange={handleCategoryFilter}
              value={selectedCategory}
            >
              {categories?.map((category) => (
                <Option key={category.id} value={category.id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </Space>
        </div>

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

      <Modal
        title={editingStyle ? 'Edit Style' : 'Add Style'}
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ is_active: true }}
        >
          <Form.Item
            label="Style Code"
            name="code"
            rules={[
              { required: true, message: 'Please enter style code' },
              { max: 50, message: 'Code must be less than 50 characters' },
            ]}
          >
            <Input placeholder="e.g., FS001, CT001" />
          </Form.Item>

          <Form.Item
            label="Style Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter style name' },
              { max: 100, message: 'Name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Formal Shirt, Casual Trouser" />
          </Form.Item>

          <Form.Item
            label="Category"
            name="category_id"
            rules={[{ required: true, message: 'Please select a category' }]}
          >
            <Select placeholder="Select category">
              {categories?.map((category) => (
                <Option key={category.id} value={category.id}>
                  {category.name}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Base Price"
            name="base_price"
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              step={0.01}
              precision={2}
              placeholder="Optional base price"
            />
          </Form.Item>

          <Form.Item
            label="Description"
            name="description"
          >
            <TextArea
              rows={3}
              placeholder="Optional description of the style"
            />
          </Form.Item>

          <Form.Item
            label="Active"
            name="is_active"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleCancel}>Cancel</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={createMutation.isLoading || updateMutation.isLoading}
              >
                {editingStyle ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Styles
