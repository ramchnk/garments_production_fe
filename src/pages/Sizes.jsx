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
  InputNumber,
  message,
  Popconfirm,
  Tag,
  Typography,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { sizesAPI } from '../services/masterDataAPI'

const { Title } = Typography

const Sizes = () => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingSize, setEditingSize] = useState(null)
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch sizes
  const { data: sizes, isLoading } = useQuery(
    ['sizes'],
    () => sizesAPI.getAll(),
    {
      onError: (error) => {
        message.error('Failed to fetch sizes')
        console.error('Sizes fetch error:', error)
      },
    }
  )

  // Create size mutation
  const createMutation = useMutation(sizesAPI.create, {
    onSuccess: () => {
      message.success('Size created successfully')
      setIsModalVisible(false)
      form.resetFields()
      queryClient.invalidateQueries(['sizes'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create size')
    },
  })

  // Update size mutation
  const updateMutation = useMutation(
    ({ id, data }) => sizesAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Size updated successfully')
        setIsModalVisible(false)
        setEditingSize(null)
        form.resetFields()
        queryClient.invalidateQueries(['sizes'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update size')
      },
    }
  )

  // Delete size mutation
  const deleteMutation = useMutation(sizesAPI.delete, {
    onSuccess: () => {
      message.success('Size deleted successfully')
      queryClient.invalidateQueries(['sizes'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete size')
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
      title: 'Sort Order',
      dataIndex: 'sort_order',
      key: 'sort_order',
      width: 120,
      sorter: (a, b) => a.sort_order - b.sort_order,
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
            title="Are you sure you want to delete this size?"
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
    setEditingSize(null)
    setIsModalVisible(true)
    form.resetFields()
  }

  const handleEdit = (size) => {
    setEditingSize(size)
    setIsModalVisible(true)
    form.setFieldsValue(size)
  }

  const handleSubmit = (values) => {
    if (editingSize) {
      updateMutation.mutate({ id: editingSize.id, data: values })
    } else {
      createMutation.mutate(values)
    }
  }

  const handleCancel = () => {
    setIsModalVisible(false)
    setEditingSize(null)
    form.resetFields()
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Sizes</Title>
            <p>Manage available sizes and their ordering for cutting ratios</p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Size
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={sizes || []}
          rowKey="id"
          loading={isLoading}
          defaultSortOrder="ascend"
          sortedInfo={{ field: 'sort_order', order: 'ascend' }}
          pagination={{
            total: sizes?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} sizes`,
          }}
        />
      </Card>

      <Modal
        title={editingSize ? 'Edit Size' : 'Add Size'}
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ is_active: true, sort_order: 0 }}
        >
          <Form.Item
            label="Size Code"
            name="code"
            rules={[
              { required: true, message: 'Please enter size code' },
              { max: 10, message: 'Code must be less than 10 characters' },
            ]}
          >
            <Input placeholder="e.g., S, M, L, XL or 32, 34, 36" />
          </Form.Item>

          <Form.Item
            label="Size Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter size name' },
              { max: 20, message: 'Name must be less than 20 characters' },
            ]}
          >
            <Input placeholder="e.g., Small, Medium, Large" />
          </Form.Item>

          <Form.Item
            label="Sort Order"
            name="sort_order"
            help="Lower numbers appear first (0 = first, 1 = second, etc.)"
          >
            <InputNumber
              style={{ width: '100%' }}
              min={0}
              placeholder="0"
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
                {editingSize ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Sizes
