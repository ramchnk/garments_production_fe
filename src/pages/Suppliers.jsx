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
  Select,
  InputNumber,
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from 'react-query'
import { suppliersAPI } from '../services/masterDataAPI'

const { Title } = Typography
const { Option } = Select

const Suppliers = () => {
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [isViewModalVisible, setIsViewModalVisible] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState(null)
  const [viewingSupplier, setViewingSupplier] = useState(null)
  const [supplierTypes, setSupplierTypes] = useState(['printing', 'stitching'])
  const [customType, setCustomType] = useState('')
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  // Fetch suppliers
  const { data: suppliers, isLoading } = useQuery(
    ['suppliers'],
    () => suppliersAPI.getAll(),
    {
      onError: (error) => {
        message.error('Failed to fetch suppliers')
        console.error('Suppliers fetch error:', error)
      },
    }
  )

  // Create supplier mutation
  const createMutation = useMutation(suppliersAPI.create, {
    onSuccess: () => {
      message.success('Supplier created successfully')
      setIsModalVisible(false)
      form.resetFields()
      queryClient.invalidateQueries(['suppliers'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to create supplier')
    },
  })

  // Update supplier mutation
  const updateMutation = useMutation(
    ({ id, data }) => suppliersAPI.update(id, data),
    {
      onSuccess: () => {
        message.success('Supplier updated successfully')
        setIsModalVisible(false)
        setEditingSupplier(null)
        form.resetFields()
        queryClient.invalidateQueries(['suppliers'])
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to update supplier')
      },
    }
  )

  // Delete supplier mutation
  const deleteMutation = useMutation(suppliersAPI.delete, {
    onSuccess: () => {
      message.success('Supplier deleted successfully')
      queryClient.invalidateQueries(['suppliers'])
    },
    onError: (error) => {
      message.error(error.response?.data?.detail || 'Failed to delete supplier')
    },
  })

  // Add custom supplier type
  const addCustomType = () => {
    if (customType && !supplierTypes.includes(customType.toLowerCase())) {
      setSupplierTypes([...supplierTypes, customType.toLowerCase()])
      form.setFieldsValue({ supplier_type: customType.toLowerCase() })
      setCustomType('')
    }
  }

  const columns = [
    {
      title: 'Supplier Type',
      dataIndex: 'supplier_type',
      key: 'supplier_type',
      width: 120,
      render: (type) => (
        <Tag color={type === 'printing' ? 'blue' : type === 'stitching' ? 'green' : 'default'}>
          {type}
        </Tag>
      ),
    },
    {
      title: 'Supplier Name',
      dataIndex: 'supplier_name',
      key: 'supplier_name',
      width: 200,
    },
    {
      title: 'Contact Person',
      dataIndex: 'contact_person',
      key: 'contact_person',
      width: 150,
    },
    {
      title: 'Contact Info',
      dataIndex: 'contact_info',
      key: 'contact_info',
      width: 150,
    },
    {
      title: 'Capacity per Day',
      dataIndex: 'capacity_per_day',
      key: 'capacity_per_day',
      width: 120,
      render: (capacity) => capacity ? `${capacity} units` : 'N/A',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={status ? 'green' : 'red'}>
          {status ? 'Active' : 'Inactive'}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => handleView(record)}
          />
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          />
          <Popconfirm
            title="Are you sure you want to delete this supplier?"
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
    setEditingSupplier(null)
    setIsModalVisible(true)
    form.resetFields()
  }

  const handleEdit = (supplier) => {
    setEditingSupplier(supplier)
    setIsModalVisible(true)
    form.setFieldsValue(supplier)
  }

  const handleView = (supplier) => {
    setViewingSupplier(supplier)
    setIsViewModalVisible(true)
  }

  const handleSubmit = (values) => {
    if (editingSupplier) {
      updateMutation.mutate({ id: editingSupplier.id, data: values })
    } else {
      createMutation.mutate(values)
    }
  }

  const handleCancel = () => {
    setIsModalVisible(false)
    setEditingSupplier(null)
    form.resetFields()
  }

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Suppliers</Title>
            <p>Manage fabric and material suppliers with their contact information</p>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            Add Supplier
          </Button>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={columns}
          dataSource={suppliers || []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            total: suppliers?.length || 0,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} suppliers`,
          }}
        />
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        title={editingSupplier ? 'Edit Supplier' : 'Add Supplier'}
        open={isModalVisible}
        onCancel={handleCancel}
        footer={null}
        width={800}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{ status: true }}
        >
          <Form.Item
            label="Supplier Type"
            name="supplier_type"
            rules={[
              { required: true, message: 'Please select or enter supplier type' },
            ]}
          >
            <Select 
              placeholder="Select supplier type"
              allowClear
              showSearch
              dropdownRender={(menu) => (
                <div>
                  {menu}
                  <div style={{ padding: '8px 12px', borderTop: '1px solid #e8e8e8' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Input
                        placeholder="Add new type"
                        value={customType}
                        onChange={(e) => setCustomType(e.target.value)}
                        onPressEnter={addCustomType}
                        style={{ flex: 1 }}
                      />
                      <Button 
                        type="primary" 
                        size="small" 
                        onClick={addCustomType}
                        disabled={!customType.trim()}
                      >
                        Add
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            >
              {supplierTypes.map((type) => (
                <Option key={type} value={type}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item
            label="Supplier Name"
            name="supplier_name"
            rules={[
              { required: true, message: 'Please enter supplier name' },
              { max: 100, message: 'Name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Aswath Tex" />
          </Form.Item>

          <Form.Item
            label="Contact Person"
            name="contact_person"
            rules={[
              { max: 100, message: 'Contact person name must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., Iyamaar" />
          </Form.Item>

          <Form.Item
            label="Contact Info"
            name="contact_info"
            rules={[
              { max: 100, message: 'Contact info must be less than 100 characters' },
            ]}
          >
            <Input placeholder="e.g., 8508507648" />
          </Form.Item>

          <Form.Item
            label="Capacity per Day"
            name="capacity_per_day"
            rules={[
              { type: 'number', message: 'Please enter a valid number' },
            ]}
          >
            <InputNumber 
              placeholder="e.g., 300"
              style={{ width: '100%' }}
              min={0}
              addonAfter="units"
            />
          </Form.Item>

          <Form.Item
            label="Status"
            name="status"
            valuePropName="checked"
          >
            <Switch checkedChildren="Active" unCheckedChildren="Inactive" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={handleCancel}>Cancel</Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={createMutation.isLoading || updateMutation.isLoading}
              >
                {editingSupplier ? 'Update' : 'Create'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* View Modal */}
      <Modal
        title="Supplier Details"
        open={isViewModalVisible}
        onCancel={() => setIsViewModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsViewModalVisible(false)}>
            Close
          </Button>,
        ]}
        width={600}
      >
        {viewingSupplier && (
          <div style={{ padding: '16px 0' }}>
            <div style={{ marginBottom: '16px' }}>
              <strong>Supplier Type:</strong> 
              <Tag 
                color={viewingSupplier.supplier_type === 'printing' ? 'blue' : viewingSupplier.supplier_type === 'stitching' ? 'green' : 'default'}
                style={{ marginLeft: '8px' }}
              >
                {viewingSupplier.supplier_type}
              </Tag>
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Supplier Name:</strong> {viewingSupplier.supplier_name}
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Contact Person:</strong> {viewingSupplier.contact_person || 'N/A'}
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Contact Info:</strong> {viewingSupplier.contact_info || 'N/A'}
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Capacity per Day:</strong> {viewingSupplier.capacity_per_day ? `${viewingSupplier.capacity_per_day} units` : 'N/A'}
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Status:</strong>
              <Tag color={viewingSupplier.status ? 'green' : 'red'} style={{ marginLeft: '8px' }}>
                {viewingSupplier.status ? 'Active' : 'Inactive'}
              </Tag>
            </div>
            <div style={{ marginBottom: '16px' }}>
              <strong>Created:</strong> {new Date(viewingSupplier.created_at).toLocaleString()}
            </div>
            {viewingSupplier.updated_at && (
              <div>
                <strong>Updated:</strong> {new Date(viewingSupplier.updated_at).toLocaleString()}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Suppliers
