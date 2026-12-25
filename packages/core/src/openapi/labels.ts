import { OPENAPI_OTHER_GROUP_NAME } from './model';

export type OpenApiLabelKey =
    | 'requestBody'
    | 'example'
    | 'examples'
    | 'sourceOperation'
    | 'responses'
    | 'apiPath'
    | 'servers'
    | 'parameters'
    | 'authentication'
    | 'groups'
    | 'dataModels'
    | 'required'
    | 'deprecated'
    | 'readOnly'
    | 'writeOnly'
    | 'defaultValue'
    | 'enumValues'
    | 'constant'
    | 'circularRef'
    | 'oneOf'
    | 'anyOf'
    | 'or'
    | 'additionalProperties'
    | 'itemStructure'
    | 'model'
    | 'optional'
    | 'responseHeaders'
    | 'undefined'
    | 'parameterName'
    | 'location'
    | 'authorizationUrl'
    | 'tokenUrl'
    | 'mutualTls'
    | 'requiredScopes'
    | 'variables'
    | 'headerParameters'
    | 'cookieParameters'
    | 'other'
    | 'models'
    | 'default'
    | 'exampleField';

const ZH: Record<OpenApiLabelKey, string> = {
    requestBody: '请求体',
    example: '示例',
    examples: '示例',
    sourceOperation: '来源接口',
    responses: '响应',
    apiPath: 'API 地址',
    servers: '服务',
    parameters: '请求参数',
    authentication: '认证方式',
    groups: '接口分组',
    dataModels: '数据模型',
    required: '必填',
    deprecated: '已废弃',
    readOnly: '只读',
    writeOnly: '只写',
    defaultValue: '默认值',
    enumValues: '可选值',
    constant: '常量',
    circularRef: '（循环引用）',
    oneOf: 'oneOf（任一）',
    anyOf: 'anyOf（任意）',
    or: '或',
    additionalProperties: '额外属性',
    itemStructure: '元素结构',
    model: '模型',
    optional: '可选',
    responseHeaders: '响应头',
    undefined: '未定义',
    parameterName: '参数名',
    location: '位置',
    authorizationUrl: '授权地址',
    tokenUrl: 'Token 地址',
    mutualTls: 'Mutual TLS 双向认证',
    requiredScopes: '所需 Scopes',
    variables: '变量',
    headerParameters: 'Header 参数',
    cookieParameters: 'Cookie 参数',
    other: '其他',
    models: '模型',
    default: '默认值',
    exampleField: '示例',
};

const EN: Record<OpenApiLabelKey, string> = {
    requestBody: 'Request body',
    example: 'Example',
    examples: 'Examples',
    sourceOperation: 'Source operation',
    responses: 'Responses',
    apiPath: 'API path',
    servers: 'Servers',
    parameters: 'Parameters',
    authentication: 'Authentication',
    groups: 'Groups',
    dataModels: 'Models',
    required: 'Required',
    deprecated: 'Deprecated',
    readOnly: 'Read only',
    writeOnly: 'Write only',
    defaultValue: 'Default',
    enumValues: 'Enum',
    constant: 'Const',
    circularRef: '(circular reference)',
    oneOf: 'oneOf',
    anyOf: 'anyOf',
    or: 'or',
    additionalProperties: 'Additional properties',
    itemStructure: 'Item structure',
    model: 'Model',
    optional: 'Optional',
    responseHeaders: 'Response headers',
    undefined: 'Undefined',
    parameterName: 'Name',
    location: 'In',
    authorizationUrl: 'Authorization URL',
    tokenUrl: 'Token URL',
    mutualTls: 'Mutual TLS',
    requiredScopes: 'Required scopes',
    variables: 'Variables',
    headerParameters: 'Header parameters',
    cookieParameters: 'Cookie parameters',
    other: 'Other',
    models: 'Models',
    default: 'Default',
    exampleField: 'Example',
};

export function isChineseOpenApiLocale(locale?: string): boolean {
    return (locale || '').toLowerCase().startsWith('zh');
}

export function openApiLabel(locale: string | undefined, key: OpenApiLabelKey): string {
    return (isChineseOpenApiLocale(locale) ? ZH : EN)[key];
}

export function openApiColon(locale: string | undefined): string {
    return isChineseOpenApiLocale(locale) ? '：' : ': ';
}

export function openApiLabelColon(locale: string | undefined, key: OpenApiLabelKey): string {
    return `${openApiLabel(locale, key)}${openApiColon(locale)}`;
}

export function openApiListSeparator(locale: string | undefined): string {
    return isChineseOpenApiLocale(locale) ? '、' : ', ';
}

export function openApiGroupTitle(locale: string | undefined, name: string): string {
    return name === OPENAPI_OTHER_GROUP_NAME ? openApiLabel(locale, 'other') : name;
}

export function openApiOperationCount(locale: string | undefined, count: number): string {
    if (isChineseOpenApiLocale(locale)) {
        return `${count} 个接口`;
    }
    return `${count} ${count === 1 ? 'operation' : 'operations'}`;
}
