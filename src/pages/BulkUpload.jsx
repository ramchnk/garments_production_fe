import React, { useState, useRef } from 'react'
import {
  Card,
  Button,
  Space,
  Upload,
  Table,
  Alert,
  Typography,
  Steps,
  message,
  Divider,
  Progress,
  Tag,
  Modal,
} from 'antd'
import {
  UploadOutlined,
  DownloadOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons'
import { useMutation } from 'react-query'
import { bulkUploadAPI } from '../services/masterDataAPI'

const { Title, Text, Link } = Typography

const BulkUpload = () => {
  const [currentStep, setCurrentStep] = useState(0)
  const [uploadedFile, setUploadedFile] = useState(null)
  const [validationResults, setValidationResults] = useState(null)
  const [uploadResults, setUploadResults] = useState(null)
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [selectedErrors, setSelectedErrors] = useState([])
  const fileInputRef = useRef(null)

  const uploadMutation = useMutation(
    ({ entityType, formData }) => bulkUploadAPI.uploadFile(entityType, formData),
    {
      onSuccess: (data) => {
        setValidationResults(data)
        setCurrentStep(1)
        message.success('File validated successfully')
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to upload file')
      },
    }
  )

  const processMutation = useMutation(
    ({ entityType, formData }) => bulkUploadAPI.processUpload(entityType, formData),
    {
      onSuccess: (data) => {
        setUploadResults(data)
        setCurrentStep(2)
        message.success('Bulk upload completed successfully')
      },
      onError: (error) => {
        message.error(error.response?.data?.detail || 'Failed to process upload')
      },
    }
  )

  const entityTypes = [
    { key: 'categories', name: 'Categories', description: 'Upload product categories' },
    { key: 'styles', name: 'Styles', description: 'Upload style designs' },
    { key: 'colors', name: 'Colors', description: 'Upload color options' },
    { key: 'sizes', name: 'Sizes', description: 'Upload size variations' },
    { key: 'suppliers', name: 'Suppliers', description: 'Upload supplier information' },
  ]

  const steps = [
    {
      title: 'Upload File',
      description: 'Select and upload your Excel file',
      icon: <UploadOutlined />,
    },
    {
      title: 'Validation',
      description: 'Review validation results',
      icon: <CheckCircleOutlined />,
    },
    {
      title: 'Complete',
      description: 'Process results',
      icon: <InfoCircleOutlined />,
    },
  ]

  const handleFileUpload = (file, entityType) => {
    const formData = new FormData()
    formData.append('file', file)
    
    setUploadedFile({ file, entityType })
    uploadMutation.mutate({ entityType, formData })
    
    return false // Prevent automatic upload
  }

  const handleProcessUpload = () => {
    if (!uploadedFile) return
    
    const formData = new FormData()
    formData.append('file', uploadedFile.file)
    
    processMutation.mutate({ 
      entityType: uploadedFile.entityType, 
      formData 
    })
  }

  const handleDownloadTemplate = (entityType) => {
    bulkUploadAPI.downloadTemplate(entityType)
      .then((blob) => {
        const url = window.URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `${entityType}_template.xlsx`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
      })
      .catch((error) => {
        message.error('Failed to download template')
      })
  }

  const handleViewErrors = (errors) => {
    setSelectedErrors(errors)
    setIsModalVisible(true)
  }

  const handleReset = () => {
    setCurrentStep(0)
    setUploadedFile(null)
    setValidationResults(null)
    setUploadResults(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const validationColumns = [
    {
      title: 'Row',
      dataIndex: 'row',
      key: 'row',
      width: 80,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={status === 'valid' ? 'green' : 'red'}>
          {status.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Data',
      dataIndex: 'data',
      key: 'data',
      render: (data) => (
        <Text code style={{ fontSize: '12px' }}>
          {JSON.stringify(data, null, 1).slice(0, 100)}...
        </Text>
      ),
    },
    {
      title: 'Errors',
      dataIndex: 'errors',
      key: 'errors',
      render: (errors) => (
        errors?.length > 0 ? (
          <Button 
            type="link" 
            size="small"
            onClick={() => handleViewErrors(errors)}
          >
            View {errors.length} errors
          </Button>
        ) : (
          <Text type="success">No errors</Text>
        )
      ),
    },
  ]

  const resultsColumns = [
    {
      title: 'Action',
      dataIndex: 'action',
      key: 'action',
      width: 100,
      render: (action) => (
        <Tag color={action === 'created' ? 'green' : 'blue'}>
          {action.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Record',
      dataIndex: 'record',
      key: 'record',
      render: (record) => (
        <div>
          <Text strong>{record.name || record.code}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: '12px' }}>
            ID: {record.id}
          </Text>
        </div>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <Title level={2}>Bulk Upload</Title>
        <p>Upload Excel files to import master data in bulk</p>
      </div>

      <Card className="page-content">
        <Steps current={currentStep} items={steps} style={{ marginBottom: 24 }} />

        {currentStep === 0 && (
          <div>
            <Alert
              message="Upload Instructions"
              description={
                <div>
                  <p>1. Download the appropriate template file for your data type</p>
                  <p>2. Fill in the data following the template format</p>
                  <p>3. Upload the completed Excel file for validation</p>
                  <p>4. Review validation results and process the upload</p>
                </div>
              }
              type="info"
              showIcon
              style={{ marginBottom: 24 }}
            />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
              {entityTypes.map((entityType) => (
                <Card
                  key={entityType.key}
                  size="small"
                  title={entityType.name}
                  extra={
                    <Button
                      type="link"
                      icon={<DownloadOutlined />}
                      onClick={() => handleDownloadTemplate(entityType.key)}
                    >
                      Template
                    </Button>
                  }
                >
                  <p style={{ marginBottom: 16 }}>{entityType.description}</p>
                  <Upload
                    accept=".xlsx,.xls"
                    showUploadList={false}
                    beforeUpload={(file) => handleFileUpload(file, entityType.key)}
                    disabled={uploadMutation.isLoading}
                  >
                    <Button 
                      icon={<UploadOutlined />} 
                      loading={uploadMutation.isLoading && uploadedFile?.entityType === entityType.key}
                      block
                    >
                      Upload {entityType.name}
                    </Button>
                  </Upload>
                </Card>
              ))}
            </div>
          </div>
        )}

        {currentStep === 1 && validationResults && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <Title level={4}>Validation Results</Title>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                <div>
                  <Text strong>Total Rows: </Text>
                  <Text>{validationResults.total_rows}</Text>
                </div>
                <div>
                  <Text strong>Valid: </Text>
                  <Text type="success">{validationResults.valid_rows}</Text>
                </div>
                <div>
                  <Text strong>Invalid: </Text>
                  <Text type="danger">{validationResults.invalid_rows}</Text>
                </div>
              </div>
              
              {validationResults.valid_rows > 0 && (
                <Progress
                  percent={Math.round((validationResults.valid_rows / validationResults.total_rows) * 100)}
                  status={validationResults.invalid_rows === 0 ? 'success' : 'active'}
                  style={{ marginBottom: 16 }}
                />
              )}
              
              {validationResults.invalid_rows === 0 ? (
                <Alert
                  message="All rows are valid!"
                  description="You can proceed with the upload."
                  type="success"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              ) : (
                <Alert
                  message="Some rows have errors"
                  description="Please review the errors below. You can still proceed to upload valid rows only."
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}
            </div>

            <Table
              columns={validationColumns}
              dataSource={validationResults.results}
              rowKey={(record, index) => index}
              pagination={{ pageSize: 10 }}
              size="small"
            />

            <Divider />

            <Space>
              <Button onClick={handleReset}>
                Start Over
              </Button>
              <Button
                type="primary"
                onClick={handleProcessUpload}
                loading={processMutation.isLoading}
                disabled={validationResults.valid_rows === 0}
              >
                Process Upload ({validationResults.valid_rows} valid rows)
              </Button>
            </Space>
          </div>
        )}

        {currentStep === 2 && uploadResults && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <Title level={4}>Upload Complete</Title>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                <div>
                  <Text strong>Created: </Text>
                  <Text type="success">{uploadResults.created}</Text>
                </div>
                <div>
                  <Text strong>Updated: </Text>
                  <Text type="warning">{uploadResults.updated}</Text>
                </div>
                <div>
                  <Text strong>Skipped: </Text>
                  <Text type="secondary">{uploadResults.skipped}</Text>
                </div>
              </div>
              
              <Alert
                message="Upload completed successfully!"
                description={`${uploadResults.created + uploadResults.updated} records were processed.`}
                type="success"
                showIcon
                style={{ marginBottom: 16 }}
              />
            </div>

            {uploadResults.details && uploadResults.details.length > 0 && (
              <>
                <Table
                  columns={resultsColumns}
                  dataSource={uploadResults.details}
                  rowKey={(record, index) => index}
                  pagination={{ pageSize: 10 }}
                  size="small"
                />
                <Divider />
              </>
            )}

            <Button type="primary" onClick={handleReset}>
              Upload More Data
            </Button>
          </div>
        )}
      </Card>

      <Modal
        title="Validation Errors"
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setIsModalVisible(false)}>
            Close
          </Button>,
        ]}
        width={600}
      >
        {selectedErrors.map((error, index) => (
          <div key={index} style={{ marginBottom: 8 }}>
            <Text type="danger">• {error}</Text>
          </div>
        ))}
      </Modal>
    </div>
  )
}

export default BulkUpload
