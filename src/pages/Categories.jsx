import React, { useState } from 'react'
import {
  Card,
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Switch,
  message,
  Popconfirm,
  Tag,
  Typography,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { categoriesAPI } from '../services/masterDataAPI'

const { Title } = Typography
const { TextArea } = Input

const Categories = () => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingCategory, setEditingCategory] = useState(null)
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch categories
  const { data: categories, isLoading } = useQuery(
    ['categories'],
    () => categoriesAPI.getAll(),
    {
      onError: (error) => {
        message.error('Failed to fetch categories')
        console.error('Categories fetch error:', error)
      },
    }
  )

  // Create category mutation
  const createMutation = useMutation(categoriesAPI.create, {
    onSuccess: () => {
      message.success('Category created successfully')
      setIsModalVisible(false)
      form.resetFields()
      queryClient.invalidateQueries(['categories'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create category')
    },
  })

  // Update category mutation
  const updateMutation = useMutation(
    ({ id, data }) => categoriesAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Category updated successfully')
        setIsModalVisible(false)
        setEditingCategory(null)
        form.resetFields()
        queryClient.invalidateQueries(['categories'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update category')
      },
    }
  )

  // Delete category mutation
  const deleteMutation = useMutation(categoriesAPI.delete, {
    onSuccess: () => {
      message.success('Category deleted successfully')
      queryClient.invalidateQueries(['categories'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete category')
    },
  })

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
      title: 'Created',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (created_at) => new Date(created_at).toLocaleDateString(),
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
            title="Are you sure you want to delete this category?"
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
    setEditingCategory(null)
    setIsModalVisible(true)
    form.resetFields()
  }

  const handleEdit = (category) => {
    setEditingCategory(category)
    setIsModalVisible(true)
    form.setFieldsValue(category)
  }

  const handleSubmit = (values) => {
    if (editingCategory) {
      updateMutation.mutate({ id: editingCategory.id, data: values })
    } else {
      createMutation.mutate(values)
    }
  }

  const handleCancel = () => {
    setIsModalVisible(false)
    setEditingCategory(null)
    form.resetFields()
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Categories</Title>
            <p>Manage apparel categories for organizing your product styles</p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Category
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={categories || []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            total: categories?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} categories`,
          }}
        />
      </Card>

      <Modal
        title={editingCategory ? 'Edit Category' : 'Add Category'}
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
            label="Category Code"
            name="code"
            rules={[
              { required: true, message: 'Please enter category code' },
              { max: 20, message: 'Code must be less than 20 characters' },
            ]}
          >
            <Input placeholder="e.g., SHIRTS, PANTS" />
          </Form.Item>

          <Form.Item
            label="Category Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter category name' },
              { max: 100, message: 'Name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Shirts, Pants" />
          </Form.Item>

          <Form.Item
            label="Description"
            name="description"
          >
            <TextArea
              rows={3}
              placeholder="Optional description of the category"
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
                {editingCategory ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Categories
