/*
 * Copyright (c) 2015 Nordic Semiconductor ASA
 *
 * SPDX-License-Identifier: LicenseRef-Nordic-4-Clause
 */

import React, { useEffect, useRef, useState } from 'react';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Tooltip from 'react-bootstrap/Tooltip';
import { useDispatch, useSelector } from 'react-redux';
import { mdiPlayBox, mdiTextBox } from '@mdi/js';
import Icon from '@mdi/react';
import {
    Card,
    colors,
    openUrl,
    showToast,
} from '@nordicsemiconductor/pc-nrfconnect-shared';

import { documentation } from '../../../../resources/docs/dashboardFields';
import {
    getDetectedAtHostLibrary,
    getIsTracing,
} from '../../tracing/traceSlice';
import { documentationMap } from '../../tracingEvents/at';
import {
    commandHasRecommeneded,
    recommendedAT,
} from '../../tracingEvents/at/recommeneded';
import { sendAT } from '../../tracingEvents/at/sendCommand';

import './DashboardCard.css';

export type DashboardCardFields = Record<string, DashboardCardField>;
export type DashboardCardField = {
    value: string | number;
    conditionalStyle?: React.CSSProperties;
};

type DashboardCard = {
    title: string;
    iconName: string;
    information?: string;
    fields: DashboardCardFields;
};

export default ({
    title,
    iconName = 'mdi-border-none-variant',
    information = '',
    fields,
}: DashboardCard) => (
    <div>
        <Card>
            <Card.Header className="tw-flex tw-flex-row tw-justify-between">
                <Card.Header.Title
                    className="tw-w-full tw-text-center"
                    cardTitle={
                        <div>
                            <span className={`mdi ${iconName} icon`} />
                            {title}
                            {information.length > 0 && (
                                <OverlayTrigger
                                    key={`overlay-${title}`}
                                    placement="bottom-end"
                                    overlay={
                                        <Tooltip id={`tooltip-${title}`}>
                                            <span className="info">
                                                {information}
                                            </span>
                                        </Tooltip>
                                    }
                                >
                                    <span className="mdi mdi-information-outline info-icon" />
                                </OverlayTrigger>
                            )}
                        </div>
                    }
                />
            </Card.Header>
            <Card.Body>
                {Object.entries(fields).map(([fieldKey, fieldValues]) => (
                    <li key={fieldKey} style={{ padding: 0 }}>
                        <CardEntry
                            fieldKey={fieldKey}
                            value={fieldValues.value}
                            title={title}
                            style={fieldValues.conditionalStyle}
                        />
                    </li>
                ))}
            </Card.Body>
        </Card>
    </div>
);

type CardEntry = {
    fieldKey: string;
    value: string | number;
    title: string;
    style?: React.CSSProperties;
};

const isCopiable = (value: string | number) => value !== 'Unknown';

const CardEntry = ({ fieldKey, value, title, style }: CardEntry) => {
    const dispatch = useDispatch();
    const [showTooltip, setShowTooltip] = useState(false);

    const fieldRef = useRef<HTMLDivElement>(null);
    const fieldValueRef = useRef<HTMLParagraphElement>(null);
    const oldValue = useRef<string | number | null>(null);

    useEffect(() => {
        if (style?.animation) {
            return;
        }
        if (
            value !== oldValue.current &&
            oldValue.current &&
            fieldRef.current
        ) {
            fieldRef.current?.classList.remove('animated-card-entry');
            setTimeout(() =>
                fieldRef?.current?.classList.add('animated-card-entry'),
            );
        }
        oldValue.current = value;
    }, [style?.animation, value]);

    const showCopiable = (copiable: boolean) => {
        if (copiable) {
            fieldValueRef.current?.classList.add('copiable');
        } else {
            fieldValueRef.current?.classList.remove('copiable');
        }
    };

    const copyFieldValue = async () => {
        if (isCopiable(value)) {
            await navigator.clipboard.writeText(value.toString());
            dispatch(
                showToast({
                    message: 'Copied to clipboard',
                    variant: 'success',
                }),
            );
            showCopiable(false);
            setShowTooltip(false);
        }
    };

    return (
        <div
            role="textbox"
            ref={fieldRef}
            tabIndex={0}
            style={{ ...style, padding: '2px 4px' }}
            className="card-entry"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
            onFocus={() => setShowTooltip(true)}
            onBlur={() => setShowTooltip(false)}
        >
            <div className="w-100 d-flex justify-content-between">
                <p>
                    <b>{fieldKey}</b>
                </p>
                <p
                    ref={fieldValueRef}
                    role="presentation"
                    onMouseEnter={() => showCopiable(true)}
                    onMouseLeave={() => showCopiable(false)}
                    onKeyDown={event => {
                        if (event.key === ' ') {
                            copyFieldValue();
                        }
                    }}
                    onClick={copyFieldValue}
                    className="text-right"
                >
                    {value}
                </p>
            </div>

            {showTooltip ? (
                <OverlayTrigger
                    key={`overlay-${fieldKey}`}
                    placement="bottom-end"
                    overlay={CardTooltip({
                        fieldKey,
                        title,
                        setShowTooltip,
                    })}
                    show={showTooltip}
                >
                    <div className="tooltip-helper" />
                </OverlayTrigger>
            ) : null}
        </div>
    );
};

type CardTooltip = {
    fieldKey: string;
    title: string;
    setShowTooltip: (show: boolean) => void;
};

const CardTooltip = ({ fieldKey, title, setShowTooltip }: CardTooltip) => {
    const {
        commands,
        description,
        title: titleFromDocumentation,
    } = getDashboardFieldDocumentation(title, fieldKey);

    const tooltipTitle = titleFromDocumentation ?? fieldKey;

    return (
        <Tooltip id={`tooltip-${fieldKey}`}>
            <div
                style={{ backgroundColor: colors.gray900, padding: '8px 16px' }}
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
            >
                <p
                    className="font-weight-bold"
                    style={{ textTransform: 'uppercase', marginBottom: '8px' }}
                >
                    {tooltipTitle}
                </p>
                <Documentation description={description} />
                <Commands commands={commands} />
            </div>
        </Tooltip>
    );
};

const Documentation = ({
    description,
}: {
    description: string | undefined;
}) => {
    if (!description) {
        return null;
    }

    return (
        <p style={{ color: colors.gray100 }}>
            {description.split('\n').map((partial, indexKey) => (
                // eslint-disable-next-line react/no-array-index-key
                <span key={indexKey}>
                    {partial}
                    <br />
                </span>
            ))}
        </p>
    );
};

const Commands = ({
    commands,
}: {
    commands: readonly (keyof typeof recommendedAT)[];
}) => {
    const dispatch = useDispatch();
    const isTracing = useSelector(getIsTracing);
    const detectedAtHostLibrary = useSelector(getDetectedAtHostLibrary);

    if (commands.length === 0) {
        return null;
    }

    return (
        <>
            <p className="font-weight-bold" style={{ marginBottom: '8px' }}>
                RELATED {commands.length > 1 ? 'COMMANDS' : 'COMMAND'}
            </p>
            {commands.map((cmd, index) => (
                <div key={`${cmd}`}>
                    <p style={{ marginBottom: 0 }}>{cmd}</p>

                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            marginBottom: '8px',
                        }}
                    >
                        <IconAction
                            action={() => openUrl(documentationMap[cmd])}
                            label="Doc"
                            icon={mdiTextBox}
                            index={index}
                        />
                        {isTracing &&
                        detectedAtHostLibrary &&
                        commandHasRecommeneded(cmd) ? (
                            <IconAction
                                action={() => {
                                    const commandsToSend = recommendedAT[cmd];
                                    if (commandsToSend) {
                                        dispatch(sendAT(commandsToSend));
                                    }
                                }}
                                label="Run command"
                                icon={mdiPlayBox}
                                index={index}
                            />
                        ) : null}
                    </div>
                </div>
            ))}
        </>
    );
};

const IconAction = ({
    action,
    label,
    icon,
    index,
    className,
}: {
    action: () => void;
    label: string;
    icon: string;
    index?: number;
    className?: string;
}) => (
    <span
        role="button"
        tabIndex={index ?? 0}
        style={{
            fontSize: '14px',
            color: colors.nordicBlue,
            display: 'flex',
            alignItems: 'center',
            verticalAlign: 'middle',
        }}
        onClick={action}
        onKeyDown={event => {
            if (event.key === 'Enter') {
                action();
            }
        }}
        className={className}
    >
        <Icon className="mr-1" path={icon} size={0.7} />
        {label}
    </span>
);

const getDashboardFieldDocumentation = (
    cardTitle: string,
    fieldKey: string,
) => {
    const cardType = cardTitle.includes('PDN')
        ? 'Packet Domain Network'
        : cardTitle;

    const tooltipDocumentation = documentation[cardType]?.[fieldKey];
    return (
        tooltipDocumentation ?? {
            commands: [],
            description: undefined,
        }
    );
};
