import React, { useState, useEffect } from 'react'
import {
  Card,
  Form,
  Input,
  Button,
  Table,
  message,
  Typography,
  Divider,
  Row,
  Col,
  InputNumber,
  Tag,
  Space,
  Modal,
  Alert,
  Statistic,
} from 'antd'
import {
  ScanOutlined,
  SearchOutlined,
  SaveOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'

const { Title, Text } = Typography
const { TextArea } = Input

const InboundDC = () => {
  const [form] = Form.useForm()
  const [dcNumber, setDcNumber] = useState('')
  const [dcDetails, setDcDetails] = useState(null)
  const [receivingData, setReceivingData] = useState([])
  const [totalSent, setTotalSent] = useState(0)
  const [totalReceived, setTotalReceived] = useState(0)
  const [dcStatus, setDcStatus] = useState('pending')
  const [billForQty, setBillForQty] = useState(0)
  const [showManualCloseModal, setShowManualCloseModal] = useState(false)
  const [manualCloseReason, setManualCloseReason] = useState('')
  const [scanModalVisible, setScanModalVisible] = useState(false)
  const [scannedBarcode, setScannedBarcode] = useState('')
  const [inboundRecords, setInboundRecords] = useState([])

  // Load outbound DCs and inbound records
  useEffect(() => {
    const outboundDCs = JSON.parse(localStorage.getItem('outboundDCs') || '[]')
    const inboundData = JSON.parse(localStorage.getItem('inboundDCs') || '[]')
    setInboundRecords(inboundData)
  }, [])

  // Handle DC number search/scan
  const handleDCSearch = () => {
    if (!dcNumber.trim()) {
      message.warning('Please enter a DC number')
      return
    }

    const outboundDCs = JSON.parse(localStorage.getItem('outboundDCs') || '[]')
    const foundDC = outboundDCs.find(dc => dc.dcNumber === dcNumber.trim())

    if (!foundDC) {
      message.error('DC not found in outbound records')
      return
    }

    // Check if DC is already processed
    const existingInbound = inboundRecords.find(record => record.dcNumber === dcNumber.trim())
    if (existingInbound) {
      message.info('DC already processed. Loading existing record...')
      loadExistingInboundRecord(existingInbound)
      return
    }

    // Load DC details and create receiving table
    setDcDetails(foundDC)
    const receivingTableData = foundDC.items.map((item, index) => ({
      key: index,
      size: item.size,
      sentQty: item.addToDC,
      receivedQty: 0,
      oilMistake: 0,
      addas: 0,
      panelMissing: 0,
      stitchingMistake: 0,
      totalDefects: 0
    }))

    setReceivingData(receivingTableData)
    setTotalSent(foundDC.totalPieces)
    setTotalReceived(0)
    setDcStatus('receiving')
    message.success(`DC ${dcNumber} loaded successfully`)
  }

  // Load existing inbound record
  const loadExistingInboundRecord = (record) => {
    setDcDetails(record.dcDetails)
    setReceivingData(record.receivingData)
    setTotalSent(record.totalSent)
    setTotalReceived(record.totalReceived)
    setDcStatus(record.status)
    setBillForQty(record.billForQty || 0)
  }

  // Handle quantity changes
  const handleQuantityChange = (key, field, value) => {
    const newData = [...receivingData]
    const record = newData.find(item => item.key === key)
    if (record) {
      record[field] = value || 0
      
      // Calculate total defects for this row
      record.totalDefects = (record.oilMistake || 0) + (record.addas || 0) + 
                           (record.panelMissing || 0) + (record.stitchingMistake || 0)
      
      setReceivingData(newData)
      
      // Calculate total received
      const newTotalReceived = newData.reduce((sum, item) => sum + (item.receivedQty || 0), 0)
      setTotalReceived(newTotalReceived)
      
      // Update status based on quantities
      updateDCStatus(newTotalReceived)
    }
  }

  // Update DC status based on received quantities
  const updateDCStatus = (receivedQty) => {
    if (receivedQty === 0) {
      setDcStatus('receiving')
    } else if (receivedQty === totalSent) {
      setDcStatus('completed')
    } else {
      setDcStatus('on_hold')
    }
  }

  // Handle barcode scan
  const handleBarcodeScan = () => {
    if (scannedBarcode.trim()) {
      setDcNumber(scannedBarcode.trim())
      setScanModalVisible(false)
      setScannedBarcode('')
      // Automatically search after scan
      setTimeout(() => handleDCSearch(), 100)
    }
  }

  // Save inbound record
  const saveInboundRecord = () => {
    if (!dcDetails) {
      message.error('No DC loaded')
      return
    }

    if (totalReceived === 0) {
      message.warning('Please enter received quantities')
      return
    }

    const inboundRecord = {
      id: `inbound_${Date.now()}`,
      dcNumber: dcDetails.dcNumber,
      dcDetails: dcDetails,
      receivingData: receivingData,
      totalSent: totalSent,
      totalReceived: totalReceived,
      status: dcStatus,
      billForQty: billForQty,
      receivedDate: new Date().toISOString(),
      defectSummary: {
        oilMistake: receivingData.reduce((sum, item) => sum + (item.oilMistake || 0), 0),
        addas: receivingData.reduce((sum, item) => sum + (item.addas || 0), 0),
        panelMissing: receivingData.reduce((sum, item) => sum + (item.panelMissing || 0), 0),
        stitchingMistake: receivingData.reduce((sum, item) => sum + (item.stitchingMistake || 0), 0)
      }
    }

    // Update existing or add new record
    const existingIndex = inboundRecords.findIndex(record => record.dcNumber === dcDetails.dcNumber)
    let updatedRecords = [...inboundRecords]
    
    if (existingIndex >= 0) {
      updatedRecords[existingIndex] = inboundRecord
      message.success('Inbound record updated successfully')
    } else {
      updatedRecords.push(inboundRecord)
      message.success('Inbound record saved successfully')
    }

    setInboundRecords(updatedRecords)
    localStorage.setItem('inboundDCs', JSON.stringify(updatedRecords))
  }

  // Handle manual close
  const handleManualClose = () => {
    if (!billForQty || billForQty <= 0) {
      message.error('Please enter bill for quantity')
      return
    }

    if (!manualCloseReason.trim()) {
      message.error('Please enter reason for manual close')
      return
    }

    const inboundRecord = {
      id: `inbound_${Date.now()}`,
      dcNumber: dcDetails.dcNumber,
      dcDetails: dcDetails,
      receivingData: receivingData,
      totalSent: totalSent,
      totalReceived: totalReceived,
      status: 'manually_closed',
      billForQty: billForQty,
      manualCloseReason: manualCloseReason,
      receivedDate: new Date().toISOString(),
      defectSummary: {
        oilMistake: receivingData.reduce((sum, item) => sum + (item.oilMistake || 0), 0),
        addas: receivingData.reduce((sum, item) => sum + (item.addas || 0), 0),
        panelMissing: receivingData.reduce((sum, item) => sum + (item.panelMissing || 0), 0),
        stitchingMistake: receivingData.reduce((sum, item) => sum + (item.stitchingMistake || 0), 0)
      }
    }

    const existingIndex = inboundRecords.findIndex(record => record.dcNumber === dcDetails.dcNumber)
    let updatedRecords = [...inboundRecords]
    
    if (existingIndex >= 0) {
      updatedRecords[existingIndex] = inboundRecord
    } else {
      updatedRecords.push(inboundRecord)
    }

    setInboundRecords(updatedRecords)
    localStorage.setItem('inboundDCs', JSON.stringify(updatedRecords))
    
    setDcStatus('manually_closed')
    setShowManualCloseModal(false)
    setManualCloseReason('')
    message.success('DC manually closed successfully')
  }

  // Status color mapping
  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'success'
      case 'on_hold': return 'warning'
      case 'manually_closed': return 'purple'
      default: return 'processing'
    }
  }

  // Status text mapping
  const getStatusText = (status) => {
    switch (status) {
      case 'completed': return 'Completed'
      case 'on_hold': return 'On Hold'
      case 'manually_closed': return 'Manually Closed'
      default: return 'Receiving'
    }
  }

  // Receiving table columns
  const receivingColumns = [
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
      width: 80,
      render: (size) => <Text strong>{size}</Text>
    },
    {
      title: 'Sent Qty',
      dataIndex: 'sentQty',
      key: 'sentQty',
      width: 100,
      render: (qty) => <Text>{qty} pcs</Text>
    },
    {
      title: 'Received Qty',
      dataIndex: 'receivedQty',
      key: 'receivedQty',
      width: 120,
      render: (qty, record) => (
        <InputNumber
          min={0}
          max={record.sentQty}
          value={qty}
          onChange={(value) => handleQuantityChange(record.key, 'receivedQty', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Oil Mistake',
      dataIndex: 'oilMistake',
      key: 'oilMistake',
      width: 100,
      render: (qty, record) => (
        <InputNumber
          min={0}
          value={qty}
          onChange={(value) => handleQuantityChange(record.key, 'oilMistake', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Addas',
      dataIndex: 'addas',
      key: 'addas',
      width: 100,
      render: (qty, record) => (
        <InputNumber
          min={0}
          value={qty}
          onChange={(value) => handleQuantityChange(record.key, 'addas', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Panel Missing',
      dataIndex: 'panelMissing',
      key: 'panelMissing',
      width: 120,
      render: (qty, record) => (
        <InputNumber
          min={0}
          value={qty}
          onChange={(value) => handleQuantityChange(record.key, 'panelMissing', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Stitching Mistake',
      dataIndex: 'stitchingMistake',
      key: 'stitchingMistake',
      width: 130,
      render: (qty, record) => (
        <InputNumber
          min={0}
          value={qty}
          onChange={(value) => handleQuantityChange(record.key, 'stitchingMistake', value)}
          style={{ width: '100%' }}
        />
      )
    },
    {
      title: 'Total Defects',
      dataIndex: 'totalDefects',
      key: 'totalDefects',
      width: 110,
      render: (defects) => (
        <Text strong style={{ color: defects > 0 ? 'red' : 'green' }}>
          {defects} pcs
        </Text>
      )
    }
  ]

  // Get on-hold DCs for display
  const getOnHoldDCs = () => {
    return inboundRecords.filter(record => record.status === 'on_hold')
  }

  // On-hold DCs table columns
  const onHoldColumns = [
    {
      title: 'DC NO',
      dataIndex: 'dcNumber',
      key: 'dcNumber',
      width: 120,
      render: (dcNumber) => <Text strong style={{ color: '#1890ff' }}>{dcNumber}</Text>,
    },
    {
      title: 'Unit',
      key: 'unit',
      width: 150,
      render: (_, record) => <Text>{record.dcDetails?.unit}</Text>
    },
    {
      title: 'Style',
      key: 'style',
      width: 100,
      render: (_, record) => <Text>{record.dcDetails?.styleNo}</Text>
    },
    {
      title: 'Color',
      key: 'color', 
      width: 100,
      render: (_, record) => <Text>{record.dcDetails?.color}</Text>
    },
    {
      title: 'Total Sent',
      dataIndex: 'totalSent',
      key: 'totalSent',
      width: 100,
      render: (qty) => <Text strong>{qty} pcs</Text>,
    },
    {
      title: 'Total Received',
      dataIndex: 'totalReceived',
      key: 'totalReceived',
      width: 120,
      render: (qty, record) => (
        <Text strong style={{ color: qty < record.totalSent ? '#ff4d4f' : '#52c41a' }}>
          {qty} pcs
        </Text>
      ),
    },
    {
      title: 'Difference',
      key: 'difference',
      width: 100,
      render: (_, record) => (
        <Text strong style={{ color: '#ff4d4f' }}>
          {record.totalSent - record.totalReceived} pcs
        </Text>
      ),
    },
    {
      title: 'Received Date',
      dataIndex: 'receivedDate',
      key: 'receivedDate',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Button
          type="link"
          size="small"
          onClick={() => {
            setDcNumber(record.dcNumber)
            handleDCSearch()
          }}
        >
          Process
        </Button>
      ),
    },
  ]

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>Inbound DC</Title>
      <Text type="secondary">Receive and process inbound delivery challans</Text>

      {/* On-Hold DCs Section */}
      {getOnHoldDCs().length > 0 && (
        <Card 
          title={`On-Hold DCs (${getOnHoldDCs().length})`}
          style={{ marginTop: '20px' }}
          extra={<Tag color="warning">Requires Attention</Tag>}
        >
          <Table
            columns={onHoldColumns}
            dataSource={getOnHoldDCs()}
            pagination={false}
            size="small"
            rowKey="id"
            scroll={{ x: 800 }}
          />
        </Card>
      )}

      {/* DC Search Section */}
      <Card title="Find Delivery Challan" style={{ marginTop: '20px' }}>
        <Row gutter={16} align="middle">
          <Col span={8}>
            <Input
              placeholder="Enter DC Number"
              value={dcNumber}
              onChange={(e) => setDcNumber(e.target.value)}
              onPressEnter={handleDCSearch}
              style={{ width: '100%' }}
            />
          </Col>
          <Col>
            <Button 
              type="primary" 
              icon={<SearchOutlined />}
              onClick={handleDCSearch}
            >
              Search DC
            </Button>
          </Col>
          <Col>
            <Button 
              icon={<ScanOutlined />}
              onClick={() => setScanModalVisible(true)}
            >
              Scan Barcode
            </Button>
          </Col>
        </Row>
      </Card>

      {/* DC Details Section */}
      {dcDetails && (
        <Card 
          title={`DC Details - ${dcDetails.dcNumber}`} 
          style={{ marginTop: '20px' }}
          extra={<Tag color={getStatusColor(dcStatus)}>{getStatusText(dcStatus)}</Tag>}
        >
          <Row gutter={24}>
            <Col span={6}>
              <Text strong>Unit: </Text>
              <Text>{dcDetails.unit}</Text>
            </Col>
            <Col span={6}>
              <Text strong>Style: </Text>
              <Text>{dcDetails.styleNo}</Text>
            </Col>
            <Col span={6}>
              <Text strong>Color: </Text>
              <Text>{dcDetails.color}</Text>
            </Col>
            <Col span={6}>
              <Text strong>CT NO: </Text>
              <Text>{dcDetails.ctNo}</Text>
            </Col>
          </Row>
          
          {/* Summary Statistics */}
          <Row gutter={16} style={{ marginTop: '20px' }}>
            <Col span={8}>
              <Statistic 
                title="Total Sent" 
                value={totalSent} 
                suffix="pcs"
                valueStyle={{ color: '#1890ff' }}
              />
            </Col>
            <Col span={8}>
              <Statistic 
                title="Total Received" 
                value={totalReceived} 
                suffix="pcs"
                valueStyle={{ color: totalReceived === totalSent ? '#52c41a' : '#faad14' }}
              />
            </Col>
            <Col span={8}>
              <Statistic 
                title="Difference" 
                value={totalSent - totalReceived} 
                suffix="pcs"
                valueStyle={{ color: totalSent - totalReceived === 0 ? '#52c41a' : '#ff4d4f' }}
              />
            </Col>
          </Row>
        </Card>
      )}

      {/* Receiving Table */}
      {receivingData.length > 0 && (
        <Card title="Receiving Details" style={{ marginTop: '20px' }}>
          <Table
            columns={receivingColumns}
            dataSource={receivingData}
            pagination={false}
            bordered
            scroll={{ x: 1000 }}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0}>
                  <Text strong>Total</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={1}>
                  <Text strong>{totalSent} pcs</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={2}>
                  <Text strong style={{ color: totalReceived === totalSent ? 'green' : 'orange' }}>
                    {totalReceived} pcs
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3}>
                  <Text strong>
                    {receivingData.reduce((sum, item) => sum + (item.oilMistake || 0), 0)} pcs
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4}>
                  <Text strong>
                    {receivingData.reduce((sum, item) => sum + (item.addas || 0), 0)} pcs
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5}>
                  <Text strong>
                    {receivingData.reduce((sum, item) => sum + (item.panelMissing || 0), 0)} pcs
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={6}>
                  <Text strong>
                    {receivingData.reduce((sum, item) => sum + (item.stitchingMistake || 0), 0)} pcs
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={7}>
                  <Text strong style={{ color: 'red' }}>
                    {receivingData.reduce((sum, item) => sum + (item.totalDefects || 0), 0)} pcs
                  </Text>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />

          {/* Status Alert */}
          {dcStatus === 'completed' && (
            <Alert
              type="success"
              message="DC Completed"
              description="All sent quantities have been received successfully."
              showIcon
              style={{ marginTop: '16px' }}
            />
          )}
          
          {dcStatus === 'on_hold' && (
            <Alert
              type="warning"
              message="DC On Hold"
              description="Received quantities do not match sent quantities. Please verify or use manual close option."
              showIcon
              style={{ marginTop: '16px' }}
            />
          )}

          {/* Action Buttons */}
          <Row gutter={16} style={{ marginTop: '20px' }}>
            <Col>
              <Button 
                type="primary" 
                icon={<SaveOutlined />}
                onClick={saveInboundRecord}
              >
                Save Inbound Record
              </Button>
            </Col>
            {dcStatus === 'on_hold' && (
              <Col>
                <Button 
                  type="default" 
                  icon={<ExclamationCircleOutlined />}
                  onClick={() => setShowManualCloseModal(true)}
                >
                  Manual Close DC
                </Button>
              </Col>
            )}
          </Row>
        </Card>
      )}

      {/* Scan Modal */}
      <Modal
        title="Scan DC Barcode"
        open={scanModalVisible}
        onCancel={() => setScanModalVisible(false)}
        onOk={handleBarcodeScan}
        okText="Use Scanned Code"
      >
        <Input
          placeholder="Scan or enter barcode here..."
          value={scannedBarcode}
          onChange={(e) => setScannedBarcode(e.target.value)}
          onPressEnter={handleBarcodeScan}
          autoFocus
        />
      </Modal>

      {/* Manual Close Modal */}
      <Modal
        title="Manual Close DC"
        open={showManualCloseModal}
        onCancel={() => setShowManualCloseModal(false)}
        onOk={handleManualClose}
        okText="Close DC"
        okButtonProps={{ danger: true }}
      >
        <Alert
          type="warning"
          message="Warning"
          description="This action will manually close the DC even if quantities don't match."
          showIcon
          style={{ marginBottom: '16px' }}
        />
        
        <Row gutter={16}>
          <Col span={12}>
            <Text strong>Bill for Quantity:</Text>
            <InputNumber
              min={1}
              max={totalSent}
              value={billForQty}
              onChange={setBillForQty}
              style={{ width: '100%', marginTop: '8px' }}
              placeholder="Enter billable quantity"
            />
          </Col>
        </Row>
        
        <div style={{ marginTop: '16px' }}>
          <Text strong>Reason for Manual Close:</Text>
          <TextArea
            rows={3}
            value={manualCloseReason}
            onChange={(e) => setManualCloseReason(e.target.value)}
            placeholder="Enter reason for manual close..."
            style={{ marginTop: '8px' }}
          />
        </div>
      </Modal>
    </div>
  )
}

export default InboundDC
