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
  ColorPicker,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { colorsAPI } from '../services/masterDataAPI'

const { Title } = Typography

const Colors = () => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingColor, setEditingColor] = useState(null)
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch colors
  const { data: colors, isLoading } = useQuery(
    ['colors'],
    () => colorsAPI.getAll(),
    {
      onError: (error) => {
        message.error('Failed to fetch colors')
        console.error('Colors fetch error:', error)
      },
    }
  )

  // Create color mutation
  const createMutation = useMutation(colorsAPI.create, {
    onSuccess: () => {
      message.success('Color created successfully')
      setIsModalVisible(false)
      form.resetFields()
      queryClient.invalidateQueries(['colors'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create color')
    },
  })

  // Update color mutation
  const updateMutation = useMutation(
    ({ id, data }) => colorsAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Color updated successfully')
        setIsModalVisible(false)
        setEditingColor(null)
        form.resetFields()
        queryClient.invalidateQueries(['colors'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update color')
      },
    }
  )

  // Delete color mutation
  const deleteMutation = useMutation(colorsAPI.delete, {
    onSuccess: () => {
      message.success('Color deleted successfully')
      queryClient.invalidateQueries(['colors'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete color')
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
      title: 'Color',
      dataIndex: 'hex_code',
      key: 'hex_code',
      width: 120,
      render: (hex_code, record) => (
        <Space>
          {hex_code && (
            <div
              style={{
                width: 24,
                height: 24,
                backgroundColor: hex_code,
                border: '1px solid #d9d9d9',
                borderRadius: '4px',
              }}
            />
          )}
          <span>{hex_code || '-'}</span>
        </Space>
      ),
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
            title="Are you sure you want to delete this color?"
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
    setEditingColor(null)
    setIsModalVisible(true)
    form.resetFields()
  }

  const handleEdit = (color) => {
    setEditingColor(color)
    setIsModalVisible(true)
    form.setFieldsValue(color)
  }

  const handleSubmit = (values) => {
    if (editingColor) {
      updateMutation.mutate({ id: editingColor.id, data: values })
    } else {
      createMutation.mutate(values)
    }
  }

  const handleCancel = () => {
    setIsModalVisible(false)
    setEditingColor(null)
    form.resetFields()
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Colors</Title>
            <p>Manage available colors for your product styles</p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Color
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={colors || []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            total: colors?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} colors`,
          }}
        />
      </Card>

      <Modal
        title={editingColor ? 'Edit Color' : 'Add Color'}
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
            label="Color Code"
            name="code"
            rules={[
              { required: true, message: 'Please enter color code' },
              { max: 20, message: 'Code must be less than 20 characters' },
            ]}
          >
            <Input placeholder="e.g., RED, BLUE, BLK" />
          </Form.Item>

          <Form.Item
            label="Color Name"
            name="name"
            rules={[
              { required: true, message: 'Please enter color name' },
              { max: 50, message: 'Name must be less than 50 characters' },
            ]}
          >
            <Input placeholder="e.g., Red, Blue, Black" />
          </Form.Item>

          <Form.Item
            label="Hex Code (Optional)"
            name="hex_code"
            rules={[
              {
                pattern: /^#[0-9A-Fa-f]{6}$/,
                message: 'Please enter a valid hex code (e.g., #FF0000)',
              },
            ]}
          >
            <Input placeholder="#FF0000" />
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
                {editingColor ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default Colors
