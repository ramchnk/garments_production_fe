import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Typography,
  Tag,
  Space,
  DatePicker,
  Button,
  Row,
  Col,
  message,
  Spin,
  Statistic,
  Select,
  Modal,
  Form,
  InputNumber,
  Divider,
} from 'antd'
import {
  ReloadOutlined,
  DownloadOutlined,
  CalendarOutlined,
  DollarOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import { productDetailsAPI } from '../services/masterDataAPI'

const { Title, Text } = Typography
const { RangePicker } = DatePicker
const { Option } = Select

const PaymentList = () => {
  const [paymentData, setPaymentData] = useState([])
  const [loading, setLoading] = useState(false)
  const [dateRange, setDateRange] = useState([])
  const [selectedUnitName, setSelectedUnitName] = useState('')
  const [productDetailsCache, setProductDetailsCache] = useState({})
  const [selectedRowKeys, setSelectedRowKeys] = useState([])
  const [recordPaymentModalVisible, setRecordPaymentModalVisible] = useState(false)
  const [paymentForm] = Form.useForm()
  const [completedPayments, setCompletedPayments] = useState([])

  // Load completed payments from localStorage and then load payment data
  useEffect(() => {
    const savedCompletedPayments = localStorage.getItem('completedPayments')
    if (savedCompletedPayments) {
      const parsedCompletedPayments = JSON.parse(savedCompletedPayments)
      setCompletedPayments(parsedCompletedPayments)
      // Load payment data after completed payments are loaded
      loadPaymentData(parsedCompletedPayments)
    } else {
      // Load payment data with empty completed payments
      loadPaymentData([])
    }
  }, [])

  // Load payment data from localStorage
  const loadPaymentData = async (completedPaymentsList = completedPayments) => {
    setLoading(true)
    try {
      const outboundDCs = JSON.parse(localStorage.getItem('outboundDCs') || '[]')
      const inboundDCs = JSON.parse(localStorage.getItem('inboundDCs') || '[]')
      
      // Filter DCs with status 'completed' or 'manually_closed'/'manually-closed'
      const eligibleOutboundDCs = outboundDCs.filter(dc => {
        // Get the latest status from inbound if available
        const inboundDC = inboundDCs.find(idc => idc.dcNumber === dc.dcNumber)
        const currentStatus = inboundDC?.status || dc.status || dc.currentStatus
        
        return currentStatus === 'completed' || 
               currentStatus === 'manually_closed' || 
               currentStatus === 'manually-closed'
      })

      // Process each eligible DC to create payment records
      const paymentRecords = []
      
      for (const dc of eligibleOutboundDCs) {
        const inboundDC = inboundDCs.find(idc => idc.dcNumber === dc.dcNumber)
        
        // Get DC completion/closure date
        let dcDate = null
        if (inboundDC) {
          // Try to get completion date from inbound
          dcDate = inboundDC.completedAt || inboundDC.receivedAt || inboundDC.createdAt
        }
        if (!dcDate) {
          dcDate = dc.createdAt // Fallback to outbound creation date
        }

        // Calculate DC quantity (total received from inbound)
        let dcQuantity = 0
        if (inboundDC) {
          // For manually closed DCs, use billing quantity
          const currentStatus = inboundDC.status || dc.status || dc.currentStatus
          if (currentStatus === 'manually_closed' || currentStatus === 'manually-closed') {
            // Use billForQty if available, otherwise sum billing quantities from received items
            if (inboundDC.billForQty) {
              dcQuantity = inboundDC.billForQty
            } else if (inboundDC.receivedItems) {
              dcQuantity = inboundDC.receivedItems.reduce((sum, item) => 
                sum + (item.billingQuantity || item.receivedQuantity || 0), 0)
            } else if (inboundDC.receivingData) {
              dcQuantity = inboundDC.receivingData.reduce((sum, item) => 
                sum + (item.billingQuantity || item.receivedQuantity || 0), 0)
            }
          } else {
            // For completed DCs, use received quantities
            if (inboundDC.receivedItems) {
              dcQuantity = inboundDC.receivedItems.reduce((sum, item) => 
                sum + (item.receivedQuantity || 0), 0)
            } else if (inboundDC.receivingData) {
              dcQuantity = inboundDC.receivingData.reduce((sum, item) => 
                sum + (item.receivedQuantity || 0), 0)
            }
          }
        }
        
        // If no inbound data or dcQuantity is 0, use original DC total pieces
        if (dcQuantity === 0) {
          dcQuantity = dc.totalPieces || 0
        }

        // Fetch cost per piece from product details
        let costPerPiece = 0
        try {
          if (dc.styleNo) {
            let productDetail = productDetailsCache[dc.styleNo]
            if (!productDetail) {
              productDetail = await productDetailsAPI.getByStyleNo(dc.styleNo)
              setProductDetailsCache(prev => ({ ...prev, [dc.styleNo]: productDetail }))
            }
            
            // Extract cost based on unit type
            if (dc.unitType === 'stitching') {
              costPerPiece = productDetail?.stitch_cost || 0
            } else if (dc.unitType === 'printing') {
              costPerPiece = productDetail?.print_cost || 0
            }
          }
        } catch (error) {
          console.error(`Failed to fetch cost for style ${dc.styleNo}:`, error)
          // Cost remains 0 if fetch fails
        }

        // Calculate DC amount
        const dcAmount = dcQuantity * costPerPiece

        paymentRecords.push({
          key: dc.dcNumber,
          dcNumber: dc.dcNumber,
          dcDate: dayjs(dcDate),
          styleNo: dc.styleNo,
          color: dc.color,
          ctNo: dc.ctNo,
          dcQuantity,
          unitType: dc.unitType,
          unitName: dc.unit,
          costPerPiece,
          dcAmount,
          originalAmount: dcAmount, // Store original total amount
          status: inboundDCs.find(idc => idc.dcNumber === dc.dcNumber)?.status || dc.status || dc.currentStatus
        })
      }

      // Sort by DC date descending
      paymentRecords.sort((a, b) => b.dcDate - a.dcDate)
      
      // Filter out only fully cleared payments (status = 'Cleared')
      const clearedDCNumbers = completedPaymentsList
        .filter(cp => cp.paymentStatus === 'Cleared')
        .map(cp => cp.dcNumber)
      const pendingPayments = paymentRecords.filter(record => 
        !clearedDCNumbers.includes(record.dcNumber)
      )
      
      // Load and apply partial payments from localStorage
      const partialPayments = JSON.parse(localStorage.getItem('partialPayments') || '[]')
      const updatedPendingPayments = pendingPayments.map(record => {
        const partialPayment = partialPayments.find(p => p.dcNumber === record.dcNumber)
        if (partialPayment) {
          return {
            ...record,
            amountPaid: partialPayment.amountPaid,
            paymentStatus: partialPayment.paymentStatus,
            remainingAmount: partialPayment.remainingAmount,
            dcAmount: partialPayment.remainingAmount, // Update amount to show remaining
            originalAmount: record.originalAmount || record.dcAmount // Preserve original amount
          }
        }
        return record
      })
      
      setPaymentData(updatedPendingPayments)
    } catch (error) {
      console.error('Error loading payment data:', error)
      message.error('Failed to load payment data')
    } finally {
      setLoading(false)
    }
  }

  // Filter data by date range and unit name
  const getFilteredData = () => {
    let filtered = paymentData
    
    // Filter by date range
    if (dateRange.length === 2) {
      const [startDate, endDate] = dateRange
      filtered = filtered.filter(record => {
        const recordDate = record.dcDate
        return recordDate.isSameOrAfter(startDate, 'day') && recordDate.isSameOrBefore(endDate, 'day')
      })
    }
    
    // Filter by unit name
    if (selectedUnitName) {
      filtered = filtered.filter(record => record.unitName === selectedUnitName)
    }
    
    return filtered
  }

  // Get unique unit names for filter dropdown
  const getUnitNames = () => {
    const unitNames = [...new Set(paymentData.map(record => record.unitName).filter(Boolean))]
    return unitNames.sort()
  }

  // Handle payment recording
  const handleRecordPayment = () => {
    if (selectedRowKeys.length === 0) {
      message.warning('Please select at least one DC to record payment')
      return
    }
    
    const selectedPayments = filteredData.filter(record => 
      selectedRowKeys.includes(record.key)
    )
    
    // Prepare form data with selected DCs
    const paymentDetails = selectedPayments.map(record => ({
      dcNumber: record.dcNumber,
      amountToBePaid: record.dcAmount,
      amountPaid: record.dcAmount, // Default to full amount
    }))
    
    paymentForm.setFieldsValue({ payments: paymentDetails })
    setRecordPaymentModalVisible(true)
  }

  // Handle individual payment recording
  const handleIndividualPayment = (record) => {
    // Prepare form data with single DC
    const paymentDetails = [{
      dcNumber: record.dcNumber,
      amountToBePaid: record.dcAmount,
      amountPaid: record.dcAmount, // Default to full amount
    }]
    
    paymentForm.setFieldsValue({ payments: paymentDetails })
    setRecordPaymentModalVisible(true)
  }

  // Handle payment submission
  const handlePaymentSubmit = (values) => {
    try {
      const { payments } = values
      const newCompletedPayments = []
      const partialPayments = []
      
      payments.forEach((payment, index) => {
        const originalRecord = filteredData.find(record => record.dcNumber === payment.dcNumber)
        if (!originalRecord) return
        
        const paymentStatus = payment.amountPaid === payment.amountToBePaid ? 'Cleared' : 'Partial'
        
        const paymentRecord = {
          ...originalRecord,
          amountPaid: payment.amountPaid,
          paymentStatus,
          paymentDate: dayjs().toISOString(),
          remainingAmount: payment.amountToBePaid - payment.amountPaid
        }
        
        if (paymentStatus === 'Cleared') {
          newCompletedPayments.push(paymentRecord)
        } else {
          // For partial payments, update the original record but keep in pending
          partialPayments.push(paymentRecord)
        }
      })
      
      // Update completed payments (only cleared ones)
      const updatedCompletedPayments = [...completedPayments, ...newCompletedPayments]
      setCompletedPayments(updatedCompletedPayments)
      localStorage.setItem('completedPayments', JSON.stringify(updatedCompletedPayments))
      
      // Save partial payments to localStorage
      if (partialPayments.length > 0) {
        const existingPartialPayments = JSON.parse(localStorage.getItem('partialPayments') || '[]')
        
        // Update or add partial payments
        const updatedPartialPayments = [...existingPartialPayments]
        partialPayments.forEach(partialPayment => {
          const existingIndex = updatedPartialPayments.findIndex(p => p.dcNumber === partialPayment.dcNumber)
          if (existingIndex >= 0) {
            updatedPartialPayments[existingIndex] = partialPayment
          } else {
            updatedPartialPayments.push(partialPayment)
          }
        })
        
        localStorage.setItem('partialPayments', JSON.stringify(updatedPartialPayments))
      }
      
      // Clear selections and close modal
      setSelectedRowKeys([])
      setRecordPaymentModalVisible(false)
      paymentForm.resetFields()
      
      // Reload payment data to reflect all changes
      loadPaymentData(updatedCompletedPayments)
      
      const clearedCount = newCompletedPayments.length
      const partialCount = partialPayments.length
      
      let successMessage = ''
      if (clearedCount > 0) successMessage += `${clearedCount} payment(s) cleared`
      if (partialCount > 0) {
        if (successMessage) successMessage += `, ${partialCount} partial payment(s) recorded`
        else successMessage = `${partialCount} partial payment(s) recorded`
      }
      
      message.success(successMessage)
    } catch (error) {
      console.error('Payment submission error:', error)
      message.error('Failed to record payment')
    }
  }

  // Calculate totals
  const filteredData = getFilteredData()
  const totalQuantity = filteredData.reduce((sum, record) => sum + record.dcQuantity, 0)
  const totalAmount = filteredData.reduce((sum, record) => sum + record.dcAmount, 0)

  // Table columns for pending payments (including partial payments)
  const columns = [
    {
      title: 'DC Date',
      dataIndex: 'dcDate',
      key: 'dcDate',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
      sorter: (a, b) => a.dcDate - b.dcDate,
    },
    {
      title: 'DC NO',
      dataIndex: 'dcNumber',
      key: 'dcNumber',
      width: 120,
      render: (dcNumber, record) => (
        <div>
          <Text strong style={{ color: '#1890ff' }}>{dcNumber}</Text>
          {(record.status === 'manually_closed' || record.status === 'manually-closed') && (
            <Tag color="purple" size="small" style={{ marginLeft: 4 }}>
              CLOSED
            </Tag>
          )}
          {record.paymentStatus === 'Partial' && (
            <Tag color="orange" size="small" style={{ marginLeft: 4 }}>
              PARTIAL
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Style No',
      dataIndex: 'styleNo',
      key: 'styleNo',
      width: 100,
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100,
    },
    {
      title: 'CT NO',
      dataIndex: 'ctNo',
      key: 'ctNo',
      width: 120,
    },
    {
      title: 'DC Quantity',
      dataIndex: 'dcQuantity',
      key: 'dcQuantity',
      width: 120,
      render: (qty) => <Text strong>{qty} pcs</Text>,
      sorter: (a, b) => a.dcQuantity - b.dcQuantity,
    },
    {
      title: 'Unit Type',
      dataIndex: 'unitType',
      key: 'unitType',
      width: 100,
      render: (type) => (
        <Tag color={type === 'stitching' ? 'green' : 'blue'}>
          {type?.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Unit Name',
      dataIndex: 'unitName',
      key: 'unitName',
      width: 150,
    },
    {
      title: 'Cost per Piece',
      dataIndex: 'costPerPiece',
      key: 'costPerPiece',
      width: 120,
      render: (cost) => `₹${cost.toFixed(2)}`,
      sorter: (a, b) => a.costPerPiece - b.costPerPiece,
    },
    {
      title: 'Total Amount',
      dataIndex: 'originalAmount',
      key: 'originalAmount',
      width: 120,
      render: (amount, record) => (
        <Text strong>₹{(record.originalAmount || record.dcAmount).toFixed(2)}</Text>
      ),
      sorter: (a, b) => (a.originalAmount || a.dcAmount) - (b.originalAmount || b.dcAmount),
    },
    {
      title: 'Partial Payment',
      dataIndex: 'amountPaid',
      key: 'amountPaid',
      width: 130,
      render: (amountPaid, record) => (
        <div>
          {record.paymentStatus === 'Partial' && amountPaid ? (
            <Text strong style={{ color: '#1890ff' }}>
              ₹{amountPaid.toFixed(2)}
            </Text>
          ) : (
            <Text style={{ color: '#999' }}>₹0.00</Text>
          )}
        </div>
      ),
      sorter: (a, b) => (a.amountPaid || 0) - (b.amountPaid || 0),
    },
    {
      title: 'Balance to Pay',
      dataIndex: 'dcAmount',
      key: 'dcAmount',
      width: 130,
      render: (amount, record) => (
        <div>
          <Text strong style={{ color: record.paymentStatus === 'Partial' ? '#ff4d4f' : '#52c41a' }}>
            ₹{amount.toFixed(2)}
          </Text>
          {record.paymentStatus === 'Partial' && (
            <Tag color="orange" size="small" style={{ marginTop: 2 }}>
              PENDING
            </Tag>
          )}
        </div>
      ),
      sorter: (a, b) => a.dcAmount - b.dcAmount,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          icon={<DollarOutlined />}
          onClick={() => handleIndividualPayment(record)}
          style={{ fontSize: '12px' }}
        >
          Pay
        </Button>
      ),
    },
  ]

  // Completed payments table columns
  const completedPaymentsColumns = [
    {
      title: 'Payment Date',
      dataIndex: 'paymentDate',
      key: 'paymentDate',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
      sorter: (a, b) => dayjs(a.paymentDate) - dayjs(b.paymentDate),
    },
    {
      title: 'DC Date',
      dataIndex: 'dcDate',
      key: 'dcDate',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
      sorter: (a, b) => a.dcDate - b.dcDate,
    },
    {
      title: 'DC NO',
      dataIndex: 'dcNumber',
      key: 'dcNumber',
      width: 120,
      render: (dcNumber, record) => (
        <div>
          <Text strong style={{ color: '#1890ff' }}>{dcNumber}</Text>
          {(record.status === 'manually_closed' || record.status === 'manually-closed') && (
            <Tag color="purple" size="small" style={{ marginLeft: 4 }}>
              CLOSED
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Style No',
      dataIndex: 'styleNo',
      key: 'styleNo',
      width: 100,
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100,
    },
    {
      title: 'CT NO',
      dataIndex: 'ctNo',
      key: 'ctNo',
      width: 120,
    },
    {
      title: 'DC Quantity',
      dataIndex: 'dcQuantity',
      key: 'dcQuantity',
      width: 120,
      render: (qty) => <Text strong>{qty} pcs</Text>,
      sorter: (a, b) => a.dcQuantity - b.dcQuantity,
    },
    {
      title: 'Unit Type',
      dataIndex: 'unitType',
      key: 'unitType',
      width: 100,
      render: (type) => (
        <Tag color={type === 'stitching' ? 'green' : 'blue'}>
          {type?.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Unit Name',
      dataIndex: 'unitName',
      key: 'unitName',
      width: 150,
    },
    {
      title: 'Cost per Piece',
      dataIndex: 'costPerPiece',
      key: 'costPerPiece',
      width: 120,
      render: (cost) => `₹${cost.toFixed(2)}`,
      sorter: (a, b) => a.costPerPiece - b.costPerPiece,
    },
    {
      title: 'Amount Paid',
      dataIndex: 'amountPaid',
      key: 'amountPaid',
      width: 120,
      render: (amount) => (
        <Text strong style={{ color: '#52c41a' }}>₹{amount.toFixed(2)}</Text>
      ),
      sorter: (a, b) => a.amountPaid - b.amountPaid,
    },
    {
      title: 'Payment Status',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      width: 100,
      render: (status) => (
        <Tag color="green">CLEARED</Tag>
      ),
    },
  ]

  // Row selection configuration
  const rowSelection = {
    selectedRowKeys,
    onChange: (selectedKeys) => {
      setSelectedRowKeys(selectedKeys)
    },
    getCheckboxProps: (record) => ({
      disabled: false,
    }),
  }

  // Export to CSV
  const exportToCSV = () => {
    try {
      const headers = [
        'DC Date', 'DC NO', 'Style No', 'Color', 'CT NO', 
        'DC Quantity', 'Unit Type', 'Unit Name', 'Cost per Piece', 'DC Amount'
      ]
      
      const csvData = filteredData.map(record => [
        record.dcDate.format('DD/MM/YYYY'),
        record.dcNumber,
        record.styleNo,
        record.color,
        record.ctNo,
        record.dcQuantity,
        record.unitType,
        record.unitName,
        record.costPerPiece.toFixed(2),
        record.dcAmount.toFixed(2)
      ])
      
      const csvContent = [headers, ...csvData]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n')
      
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const link = document.createElement('a')
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', `payment_list_${dayjs().format('YYYY-MM-DD')}.csv`)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      
      message.success('Payment list exported successfully')
    } catch (error) {
      console.error('Export error:', error)
      message.error('Failed to export payment list')
    }
  }

  return (
    <div>
      <div className="page-header">
        <Title level={2}>Payment List</Title>
        <p>DC-wise payment details for completed and manually closed DCs</p>
      </div>

      {/* Summary Cards */}
      <Row gutter={24} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic 
              title="Total DCs" 
              value={filteredData.length} 
              prefix={<CalendarOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic 
              title="Total Quantity" 
              value={totalQuantity} 
              suffix="pcs"
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic 
              title="Total Amount" 
              value={totalAmount.toFixed(2)} 
              prefix="₹"
              precision={2}
            />
          </Card>
        </Col>
      </Row>

      {/* Filters and Actions */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16} justify="space-between" align="middle">
          <Col xs={24} md={16}>
            <Space wrap>
              <div>
                <Text strong>Filter by Date:</Text>
                <RangePicker
                  value={dateRange}
                  onChange={setDateRange}
                  format="DD/MM/YYYY"
                  placeholder={['Start Date', 'End Date']}
                  style={{ marginLeft: 8 }}
                />
              </div>
              
              <div>
                <Text strong>Filter by Unit:</Text>
                <Select
                  value={selectedUnitName}
                  onChange={setSelectedUnitName}
                  placeholder="Select Unit"
                  style={{ width: 200, marginLeft: 8 }}
                  allowClear
                >
                  {getUnitNames().map(unitName => (
                    <Option key={unitName} value={unitName}>
                      {unitName}
                    </Option>
                  ))}
                </Select>
              </div>
              
              <Button 
                onClick={() => {
                  setDateRange([])
                  setSelectedUnitName('')
                }}
                size="small"
              >
                Clear Filters
              </Button>
            </Space>
          </Col>
          <Col xs={24} md={8} style={{ textAlign: 'right' }}>
            <Space>
              <Button 
                icon={<ReloadOutlined />} 
                onClick={() => loadPaymentData()}
                loading={loading}
              >
                Refresh
              </Button>
              <Button 
                type="primary" 
                icon={<DownloadOutlined />} 
                onClick={exportToCSV}
                disabled={filteredData.length === 0}
              >
                Export CSV
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Payment Actions */}
      <Card style={{ marginBottom: 16 }}>
        <Row justify="space-between" align="middle">
          <Col>
            <Text>
              {selectedRowKeys.length > 0 && (
                <span style={{ color: '#1890ff' }}>
                  {selectedRowKeys.length} DC(s) selected
                </span>
              )}
            </Text>
          </Col>
          <Col>
            <Button
              type="primary"
              icon={<DollarOutlined />}
              onClick={handleRecordPayment}
              disabled={selectedRowKeys.length === 0}
            >
              Record Payment
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Pending Payment Data Table */}
      <Card>
        <Title level={4} style={{ marginBottom: 16 }}>Pending Payments</Title>
        <Spin spinning={loading}>
          <Table
            rowSelection={rowSelection}
            columns={columns}
            dataSource={filteredData}
            pagination={{
              pageSize: 50,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
              pageSizeOptions: ['20', '50', '100', '200']
            }}
            scroll={{ x: 1200 }}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell />
                <Table.Summary.Cell colSpan={5}>
                  <Text strong>Total:</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell>
                  <Text strong style={{ color: '#1890ff' }}>{totalQuantity} pcs</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell colSpan={2} />
                <Table.Summary.Cell>
                  <Text strong style={{ color: '#52c41a' }}>₹{totalAmount.toFixed(2)}</Text>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
        </Spin>
      </Card>

      {/* Completed Payments Table - Only Cleared Payments */}
      {completedPayments.filter(cp => cp.paymentStatus === 'Cleared').length > 0 && (
        <Card style={{ marginTop: 24 }}>
          <Title level={4} style={{ marginBottom: 16 }}>Payment Completed List (Cleared)</Title>
          <Table
            columns={completedPaymentsColumns}
            dataSource={completedPayments.filter(cp => cp.paymentStatus === 'Cleared')}
            pagination={{
              pageSize: 20,
              showSizeChanger: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} cleared payments`,
            }}
            scroll={{ x: 1400 }}
          />
        </Card>
      )}

      {/* Record Payment Modal */}
      <Modal
        title="Record Payment Details"
        open={recordPaymentModalVisible}
        onCancel={() => {
          setRecordPaymentModalVisible(false)
          paymentForm.resetFields()
        }}
        width={800}
        footer={null}
      >
        <Form
          form={paymentForm}
          layout="vertical"
          onFinish={handlePaymentSubmit}
        >
          <Form.List name="payments">
            {(fields) => (
              <div>
                {fields.map(({ key, name, ...restField }) => (
                  <Card key={key} size="small" style={{ marginBottom: 16 }}>
                    <Row gutter={16} align="middle">
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          label="DC Number"
                          name={[name, 'dcNumber']}
                        >
                          <Text strong style={{ color: '#1890ff' }}>
                            {paymentForm.getFieldValue(['payments', name, 'dcNumber'])}
                          </Text>
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          label="Amount to be Paid"
                          name={[name, 'amountToBePaid']}
                        >
                          <Text strong style={{ color: '#52c41a' }}>
                            ₹{paymentForm.getFieldValue(['payments', name, 'amountToBePaid'])?.toFixed(2)}
                          </Text>
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          label="Amount Paid"
                          name={[name, 'amountPaid']}
                          rules={[
                            { required: true, message: 'Please enter amount paid' },
                            { type: 'number', min: 0, message: 'Amount must be positive' },
                          ]}
                        >
                          <InputNumber
                            style={{ width: '100%' }}
                            precision={2}
                            formatter={value => `₹ ${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                            parser={value => value.replace(/₹\s?|(,*)/g, '')}
                            placeholder="Enter paid amount"
                          />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Text type="secondary">
                          {(() => {
                            const amountToBePaid = paymentForm.getFieldValue(['payments', name, 'amountToBePaid']) || 0
                            const amountPaid = paymentForm.getFieldValue(['payments', name, 'amountPaid']) || 0
                            const status = amountPaid === amountToBePaid ? 'Cleared' : 'Partial'
                            return (
                              <Tag color={status === 'Cleared' ? 'green' : 'orange'}>
                                {status}
                              </Tag>
                            )
                          })()}
                        </Text>
                      </Col>
                    </Row>
                  </Card>
                ))}
              </div>
            )}
          </Form.List>
          
          <Divider />
          
          <Row justify="end">
            <Space>
              <Button 
                onClick={() => {
                  setRecordPaymentModalVisible(false)
                  paymentForm.resetFields()
                }}
              >
                Cancel
              </Button>
              <Button type="primary" htmlType="submit">
                Record Payment
              </Button>
            </Space>
          </Row>
        </Form>
      </Modal>
    </div>
  )
}

export default PaymentList
